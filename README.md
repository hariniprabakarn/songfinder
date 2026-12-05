
# 🎵 SongFinder

> Identify music around you in seconds.

![React](https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Python](https://img.shields.io/badge/Backend-Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Vite](https://img.shields.io/badge/Build-Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![ShazamIO](https://img.shields.io/badge/Recognition-ShazamIO-0088FF?style=for-the-badge)
![Web Audio](https://img.shields.io/badge/Audio-Web_Audio_API-orange?style=for-the-badge)

## Overview

SongFinder is a full-stack music recognition application that identifies songs from microphone recordings or uploaded audio files using ShazamIO.

It integrates real-time audio frequency visualization, asynchronous song recognition, and local recognition history through a responsive web interface.

## Features

- Microphone-based audio recording (up to 10 seconds).
- Audio file upload for song identification.
- Real-time FFT-based audio frequency visualization.
- Song title, artist, album and artwork retrieval.
- Direct Spotify links.
- Local recognition history.
- Responsive dark-themed interface.

## System Architecture

![System Architecture](assets/architecture.png)

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, CSS |
| Backend | Python |
| Audio Capture | MediaRecorder API |
| Audio Analysis | Web Audio API, FFT |
| Music Recognition | ShazamIO |
| Local Storage | Browser LocalStorage |
| Communication | REST API |

## Workflow

1. Record or upload an audio sample.
2. Visualize frequency components during recording.
3. Send the audio sample to the backend.
4. Identify the song using ShazamIO.
5. Display song metadata and store recognition history.

## Requirements

- Python
- Node.js and npm
- Internet connection
- Microphone access or an audio file

## Acknowledgements

Music recognition is powered by Shazam through ShazamIO.
