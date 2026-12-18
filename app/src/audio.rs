//! Odtwarzanie dzwonków w osobnym wątku (rodio).

use std::fs::File;
use std::io::BufReader;
use std::path::PathBuf;
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::thread;
use std::time::{Duration, Instant};

use rodio::{Decoder, OutputStream, Sink, Source};

pub enum AudioCmd {
    Play {
        path: PathBuf,
        volume: f32,
        secs: u32,
        looped: bool,
    },
    Stop,
}

pub fn spawn() -> Sender<AudioCmd> {
    let (tx, rx) = mpsc::channel::<AudioCmd>();
    thread::Builder::new()
        .name("ferrnote-audio".into())
        .spawn(move || {
            // OutputStream nie jest Send – żyje tylko w tym wątku.
            let mut current: Option<(OutputStream, Sink)> = None;
            let mut deadline: Option<Instant> = None;
            loop {
                let cmd = match deadline {
                    Some(d) => {
                        let now = Instant::now();
                        if now >= d || current.as_ref().map_or(false, |(_, s)| s.empty()) {
                            if let Some((_, s)) = current.take() {
                                s.stop();
                            }
                            deadline = None;
                            continue;
                        }
                        let wait = (d - now).min(Duration::from_millis(250));
                        match rx.recv_timeout(wait) {
                            Ok(c) => Some(c),
                            Err(RecvTimeoutError::Timeout) => None,
                            Err(RecvTimeoutError::Disconnected) => break,
                        }
                    }
                    None => match rx.recv() {
                        Ok(c) => Some(c),
                        Err(_) => break,
                    },
                };
                match cmd {
                    None => {}
                    Some(AudioCmd::Stop) => {
                        if let Some((_, s)) = current.take() {
                            s.stop();
                        }
                        deadline = None;
                    }
                    Some(AudioCmd::Play { path, volume, secs, looped }) => {
                        if let Some((_, s)) = current.take() {
                            s.stop();
                        }
                        deadline = None;
                        // Świeży strumień przy każdym dzwonku – odporne na zmianę urządzenia audio.
                        let Ok((stream, handle)) = OutputStream::try_default() else { continue };
                        let Ok(sink) = Sink::try_new(&handle) else { continue };
                        let Ok(file) = File::open(&path) else { continue };
                        let Ok(dec) = Decoder::new(BufReader::new(file)) else { continue };
                        sink.set_volume(volume.clamp(0.0, 1.0));
                        if looped {
                            sink.append(dec.buffered().repeat_infinite());
                        } else {
                            sink.append(dec);
                        }
                        current = Some((stream, sink));
                        deadline = Some(Instant::now() + Duration::from_secs(secs.max(1) as u64));
                    }
                }
            }
        })
        .expect("audio thread");
    tx
}
