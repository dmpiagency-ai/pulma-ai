import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechConstructor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition(onFinalTranscript: (text: string) => void) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechConstructor()));
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
    setInterimText('');
  }, []);

  const start = useCallback(() => {
    setErrorMsg(null);
    const Ctor = getSpeechConstructor();
    if (!Ctor) {
      setErrorMsg('Ditado por voz não disponível neste navegador. Escreve directamente no campo.');
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'pt-PT';
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalChunk += res[0].transcript;
          } else {
            interimChunk += res[0].transcript;
          }
        }
        setInterimText(interimChunk);
        if (finalChunk.trim()) {
          onFinalTranscript(finalChunk.trim());
        }
      };
      rec.onerror = () => {
        setErrorMsg('Não foi possível captar áudio. Verifica as permissões de microfone.');
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
        setInterimText('');
      };
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setErrorMsg('Erro ao iniciar microfone neste dispositivo.');
      setListening(false);
    }
  }, [onFinalTranscript]);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  return { supported, listening, interimText, errorMsg, start, stop, toggle };
}
