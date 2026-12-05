
import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

function App() {

    /* ==============================
       State Management
       ============================== */

    const [state, S] = useState('idle');
    const [result, R] = useState(null);
    const [error, E] = useState('');

    const [history, H] = useState(() => {
        try {
            return JSON.parse(
                localStorage.getItem('songfinder-history') || '[]'
            );
        } catch {
            return [];
        }
    });

    const [show, V] = useState(false);
    const [bars, B] = useState(Array(48).fill(4));


    /* ==============================
       References
       ============================== */

    const rec = useRef(null);
    const stream = useRef(null);
    const ctx = useRef(null);
    const frame = useRef(null);
    const timer = useRef(null);
    const busy = useRef(false);
    const input = useRef(null);


    /* ==============================
       Resource Cleanup
       ============================== */

    function cleanup() {
        clearTimeout(timer.current);
        cancelAnimationFrame(frame.current);

        stream.current?.getTracks().forEach(t => t.stop());
        stream.current = null;

        ctx.current?.close().catch(() => {});
        ctx.current = null;

        B(Array(48).fill(4));
    }

    useEffect(() => () => {
        cleanup();
    }, []);


    /* ==============================
       Song Recognition
       ============================== */

    async function identify(file) {
        S('searching');
        E('');
        R(null);

        try {
            const form = new FormData();
            form.append('file', file);

            const res = await fetch(API + '/api/recognize', {
                method: 'POST',
                body: form
            });

            const data = await res.json();

            if (!res.ok) {
                throw Error(data.detail || 'Request failed');
            }

            if (data.status === 'unknown') {
                S('unknown');
                return;
            }

            R(data);
            S('matched');

            // Save recognition result to history
            H(old => {
                const next = [
                    {
                        ...data,
                        identified_at: new Date().toISOString()
                    },
                    ...old
                ].slice(0, 50);

                try {
                    localStorage.setItem(
                        'songfinder-history',
                        JSON.stringify(next)
                    );
                } catch {}

                return next;
            });

        } catch (e) {
            E(e.message);
            S('error');

        } finally {
            busy.current = false;
        }
    }


    /* ==============================
       Microphone Recording
       ============================== */

    async function start() {
        if (busy.current) return;

        busy.current = true;

        E('');
        R(null);
        S('permission');

        try {
            // Check browser support
            if (
                !navigator.mediaDevices?.getUserMedia ||
                !window.MediaRecorder
            ) {
                throw Error(
                    'Microphone capture unavailable. Use localhost or HTTPS, or upload audio.'
                );
            }

            // Request microphone access
            stream.current = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });

            // Select supported audio format
            const mime = [
                'audio/webm;codecs=opus',
                'audio/mp4',
                'audio/webm'
            ].find(x => MediaRecorder.isTypeSupported(x));

            const recorder = new MediaRecorder(
                stream.current,
                mime ? { mimeType: mime } : {}
            );

            rec.current = recorder;

            const chunks = [];

            // Collect recorded audio
            recorder.ondataavailable = e => {
                if (e.data.size) {
                    chunks.push(e.data);
                }
            };

            // Handle recording errors
            recorder.onerror = () => {
                cleanup();
                busy.current = false;
                E('Recording failed');
                S('error');
            };

            // Process audio after recording stops
            recorder.onstop = () => {
                const type = recorder.mimeType || 'audio/webm';

                cleanup();

                identify(
                    new File(
                        chunks,
                        type.includes('mp4')
                            ? 'recording.m4a'
                            : 'recording.webm',
                        { type }
                    )
                );
            };

            recorder.start();
            S('listening');

            // Automatically stop after 10 seconds
            timer.current = setTimeout(() => {
                if (recorder.state === 'recording') {
                    recorder.stop();
                }
            }, 10000);


            /* ==============================
               Real-Time Audio Visualization
               ============================== */

            try {
                ctx.current = new AudioContext();
                await ctx.current.resume();

                const a = ctx.current.createAnalyser();

                a.fftSize = 256;

                ctx.current
                    .createMediaStreamSource(stream.current)
                    .connect(a);

                const values = new Uint8Array(
                    a.frequencyBinCount
                );

                function draw() {
                    a.getByteFrequencyData(values);

                    B(
                        Array.from(
                            { length: 48 },
                            (_, i) => Math.max(4, values[i] / 3)
                        )
                    );

                    frame.current = requestAnimationFrame(draw);
                }

                draw();

            } catch {}

        } catch (e) {
            cleanup();
            busy.current = false;
            E(e.message);
            S('error');
        }
    }


    /* ==============================
       Microphone Button Handler
       ============================== */

    function click() {
        if (state === 'listening') {
            if (rec.current?.state === 'recording') {
                rec.current.stop();
            }
        } else {
            start();
        }
    }


    /* ==============================
       Song Result Card
       ============================== */

    function song(r) {
        return (
            <article>
                {r.artwork && (
                    <img
                        src={r.artwork}
                        alt="Album artwork"
                    />
                )}

                <div>
                    <h2>{r.title}</h2>

                    <p>{r.artist}</p>

                    <small>
                        {[
                            r.album,
                            r.release_date?.slice(0, 4),
                            r.timestamp && `At ${r.timestamp}`
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </small>

                    <a
                        href={r.spotify_url}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Find on Spotify ↗
                    </a>
                </div>
            </article>
        );
    }


    /* ==============================
       User Interface
       ============================== */

    return (
        <main>

            {/* Header */}

            <header>
                <strong>≋ SongFinder</strong>

                <button onClick={() => V(!show)}>
                    {show ? 'Back' : 'History ↶'}
                </button>
            </header>


            {/* Recognition History */}

            {show ? (
                <section>
                    <h1>Recognition history</h1>

                    {history.length ? (
                        history.map((r, i) => (
                            <React.Fragment key={i}>
                                {song(r)}
                            </React.Fragment>
                        ))
                    ) : (
                        <p>No songs yet.</p>
                    )}

                    <button
                        onClick={() => {
                            H([]);
                            localStorage.removeItem(
                                'songfinder-history'
                            );
                        }}
                    >
                        Clear history
                    </button>
                </section>

            ) : (
                <>

                    {/* Main Recognition Section */}

                    <section className="hero">

                        <h1>
                            {({
                                listening: 'Listening…',
                                searching: 'Finding your song…',
                                permission: 'Waiting for microphone…',
                                unknown: 'No match found',
                                error: 'Something went wrong'
                            })[state] || "What's that song?"}
                        </h1>


                        {/* Microphone Button */}

                        <button
                            className={
                                'mic ' +
                                (state === 'listening' ? 'pulse' : '')
                            }
                            aria-label={
                                state === 'listening'
                                    ? 'Stop recording'
                                    : 'Start recording'
                            }
                            disabled={
                                state === 'searching' ||
                                state === 'permission'
                            }
                            onClick={click}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                width="48"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                            >
                                <rect
                                    x="9"
                                    y="2"
                                    width="6"
                                    height="13"
                                    rx="3"
                                />

                                <path
                                    d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"
                                />
                            </svg>
                        </button>


                        {/* Recording Status */}

                        <p aria-live="polite">
                            {state === 'listening'
                                ? 'Tap to stop · maximum 10 seconds'
                                : state === 'searching'
                                    ? 'Searching the music catalogue'
                                    : 'Tap to identify music around you'}
                        </p>


                        {/* Audio Visualization */}

                        <div className="wave">
                            {bars.map((h, i) => (
                                <i
                                    key={i}
                                    style={{ height: h }}
                                />
                            ))}
                        </div>


                        {/* Audio File Upload */}

                        <button
                            disabled={busy.current}
                            onClick={() => input.current.click()}
                        >
                            Upload audio instead
                        </button>

                        <input
                            ref={input}
                            hidden
                            type="file"
                            accept="audio/*,.webm,.m4a"
                            onChange={e => {
                                const f = e.target.files[0];

                                if (f && !busy.current) {
                                    busy.current = true;
                                    identify(f);
                                }

                                e.target.value = '';
                            }}
                        />


                        {/* Privacy Notice */}

                        <small>
                            Audio is sent to Shazam via ShazamIO for
                            recognition. Record only music you have
                            permission to share.
                        </small>

                    </section>


                    {/* Recognition Result */}

                    {result && song(result)}


                    {/* Error Message */}

                    {error && (
                        <p role="alert" className="error">
                            {error}
                        </p>
                    )}


                    {/* No Match Message */}

                    {state === 'unknown' && (
                        <p>
                            Try a clearer sample with less background noise.
                        </p>
                    )}

                </>
            )}


            {/* Footer */}

            <footer>
                Music recognition powered by Shazam via ShazamIO
                · Internet required
            </footer>

        </main>
    );
}


/* ==============================
   Application Entry Point
   ============================== */

createRoot(document.getElementById('root')).render(<App />);
