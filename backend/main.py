import asyncio
import tempfile
from pathlib import Path
from urllib.parse import quote
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from shazamio import Shazam

app = FastAPI(title='SongFinder')
app.add_middleware(CORSMiddleware, allow_origins=['http://localhost:5173','http://127.0.0.1:5173'], allow_methods=['GET','POST'], allow_headers=['*'])
MAX_BYTES = 10 * 1024 * 1024

@app.get('/api/health')
def health():
    return {'configured': True, 'provider': 'ShazamIO'}

def normalize(payload):
    track = payload.get('track')
    if not track:
        return {'status': 'unknown'}
    title = track.get('title') or 'Unknown title'
    artist = track.get('subtitle') or 'Unknown artist'
    metadata = {item.get('title'): item.get('text') for section in track.get('sections', []) for item in section.get('metadata', [])}
    images = track.get('images') or {}
    return {'status':'matched','title':title,'artist':artist,'album':metadata.get('Album'),'release_date':metadata.get('Released'),'timestamp':None,'artwork':images.get('coverarthq') or images.get('coverart'),'spotify_url':'https://open.spotify.com/search/'+quote(title+' '+artist)}

@app.post('/api/recognize')
async def recognize(file: UploadFile = File(...)):
    try:
        data = await file.read(MAX_BYTES + 1)
        if not data:
            raise HTTPException(400, 'Empty audio file.')
        if len(data) > MAX_BYTES:
            raise HTTPException(413, 'Audio exceeds 10 MiB.')
        suffix = Path(file.filename or 'recording.webm').suffix
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / ('recording' + suffix)
            path.write_bytes(data)
            result = await asyncio.wait_for(Shazam().recognize(str(path)), timeout=45)
            return normalize(result)
    except HTTPException:
        raise
    except Exception as error:
        print('Recognition error:', repr(error))
        raise HTTPException(502, 'Recognition failed. Try recording again.') from error
    finally:
        await file.close()
