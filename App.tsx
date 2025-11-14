import React, { useState, useRef, useCallback, useEffect } from 'react';
// FIX: Import `Blob` as `GenaiBlob` to avoid conflict with browser's `Blob`, and remove non-exported `LiveSession`.
import { GoogleGenAI, LiveServerMessage, Modality, Blob as GenaiBlob } from '@google/genai';
import { AVAILABLE_VOICES, VoiceOption, TranscriptionMessage } from './types';
import VoiceSelector from './components/VoiceSelector';
import MicIcon from './components/icons/MicIcon';
import StopIcon from './components/icons/StopIcon';
import SettingsIcon from './components/icons/SettingsIcon';
import NoCameraIcon from './components/icons/NoCameraIcon';
import GlassesIcon from './components/icons/GlassesIcon';
import ChatBubble from './components/ChatBubble';

// --- Audio Helper Functions (as per Gemini API docs) ---

function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64data = reader.result as string;
            resolve(base64data.split(',')[1]);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};

const App: React.FC = () => {
  const [sessionActive, setSessionActive] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption['value']>('Zephyr');
  const [statusMessage, setStatusMessage] = useState('Click the microphone to start');
  const [transcriptions, setTranscriptions] = useState<TranscriptionMessage[]>([]);

  // FIX: Use `any` for the session promise ref as `LiveSession` is not an exported type.
  const sessionPromiseRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const messageIdCounterRef = useRef(0);
  const chatContainerRef = useRef<HTMLDivElement>(null);


  const stopCamera = useCallback(() => {
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
        videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  }, []);

  const stopSession = useCallback(() => {
    if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then((session: { close: () => void }) => session.close());
        sessionPromiseRef.current = null;
    }
    stopCamera();
    if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach(track => track.stop());
        audioStreamRef.current = null;
    }
    if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current = null;
    }
    if(audioContextRef.current && audioContextRef.current.state !== 'closed'){
        audioContextRef.current.close();
        audioContextRef.current = null;
    }
    setSessionActive(false);
    setStatusMessage('Session ended. Click to start again.');
    setTranscriptions([]);
    messageIdCounterRef.current = 0;
  }, [stopCamera]);

  const startCamera = useCallback(async (): Promise<boolean> => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        mediaStreamRef.current = stream;
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
        }
        setIsCameraOn(true);
        
        frameIntervalRef.current = window.setInterval(() => {
            if (videoRef.current && canvasRef.current && sessionPromiseRef.current) {
                const video = videoRef.current;
                const canvas = canvasRef.current;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
                canvas.toBlob(async (blob) => {
                    if (blob) {
                        const base64Data = await blobToBase64(blob);
                        sessionPromiseRef.current?.then((session) => {
                            session.sendRealtimeInput({ media: { data: base64Data, mimeType: 'image/jpeg' } });
                        });
                    }
                }, 'image/jpeg', 0.8);
            }
        }, 1000 / 5); // 5 FPS
        return true;
    } catch (error) {
        console.error("Error accessing camera:", error);
        if (error instanceof DOMException && (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError')) {
            setStatusMessage("Camera not found. Please ensure it's connected and enabled.");
        } else if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) {
            setStatusMessage("Camera access denied. Please allow permission in your browser settings.");
        } else {
            setStatusMessage("Could not access camera. Another app might be using it.");
        }
        setIsCameraOn(false);
        return false;
    }
  }, []);

  const toggleCamera = async () => {
    if (!sessionActive) {
        setStatusMessage("Start a session first to enable the camera.");
        return;
    }

    if (isCameraOn) {
        stopCamera();
        setStatusMessage("Camera off.");
    } else {
        setStatusMessage("Starting camera...");
        const success = await startCamera();
        if (success) {
            setStatusMessage("Camera on. Gemini can now see.");
        } 
    }
};

  const startSession = useCallback(async () => {
    if (sessionActive) {
      stopSession();
      return;
    }
    
    setSessionActive(true);
    setStatusMessage('Connecting to Gemini...');

    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

        const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        let nextStartTime = 0;
        const sources = new Set<AudioBufferSourceNode>();

        sessionPromiseRef.current = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: async () => {
                    setStatusMessage('Connection open. Speak now!');
                    // Start microphone audio streaming
                    audioStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
                    const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                    audioContextRef.current = inputAudioContext;

                    const source = inputAudioContext.createMediaStreamSource(audioStreamRef.current);
                    const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = scriptProcessor;

                    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        const l = inputData.length;
                        const int16 = new Int16Array(l);
                        for (let i = 0; i < l; i++) {
                            int16[i] = inputData[i] * 32768;
                        }
                        // FIX: Use `GenaiBlob` for the object sent to the API.
                        const pcmBlob: GenaiBlob = {
                            data: encode(new Uint8Array(int16.buffer)),
                            mimeType: 'audio/pcm;rate=16000',
                        };
                        if (sessionPromiseRef.current) {
                            sessionPromiseRef.current.then((session) => {
                                session.sendRealtimeInput({ media: pcmBlob });
                            });
                        }
                    };
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(inputAudioContext.destination);
                },
                onmessage: async (message: LiveServerMessage) => {
                    // Handle transcription
                    // FIX: The `isFinal` property does not exist on the `Transcription` type.
                    // This logic now handles interim transcription parts and uses `turnComplete`
                    // to mark a message as final.
                    if (message.serverContent?.inputTranscription) {
                        const { text } = message.serverContent.inputTranscription;
                        if (text) {
                            setTranscriptions(prev => {
                                const lastMessage = prev[prev.length - 1];
                                if (lastMessage && lastMessage.speaker === 'user' && !lastMessage.isFinal) {
                                    return prev.map((msg, index) => 
                                        index === prev.length - 1 ? { ...msg, text } : msg
                                    );
                                } else {
                                    return [...prev, { id: ++messageIdCounterRef.current, speaker: 'user', text, isFinal: false }];
                                }
                            });
                        }
                    }

                    // FIX: The `isFinal` property does not exist on the `Transcription` type.
                    // This logic now handles interim transcription parts and uses `turnComplete`
                    // to mark a message as final.
                    if (message.serverContent?.outputTranscription) {
                        const { text } = message.serverContent.outputTranscription;
                         if (text) {
                            setTranscriptions(prev => {
                                const lastMessage = prev[prev.length - 1];
                                if (lastMessage && lastMessage.speaker === 'model' && !lastMessage.isFinal) {
                                    return prev.map((msg, index) => 
                                        index === prev.length - 1 ? { ...msg, text } : msg
                                    );
                                } else {
                                    return [...prev, { id: ++messageIdCounterRef.current, speaker: 'model', text, isFinal: false }];
                                }
                            });
                        }
                    }

                    // FIX: Use `turnComplete` to mark the current transcription messages as final.
                    if (message.serverContent?.turnComplete) {
                        setTranscriptions(prev => 
                            prev.map(msg => msg.isFinal ? msg : { ...msg, isFinal: true })
                        );
                    }
                    
                    // Handle audio playback
                    const base64EncodedAudioString = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                    if (base64EncodedAudioString) {
                        nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
                        const audioBuffer = await decodeAudioData(
                            decode(base64EncodedAudioString),
                            outputAudioContext,
                            24000,
                            1,
                        );
                        const source = outputAudioContext.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(outputAudioContext.destination);
                        source.addEventListener('ended', () => { sources.delete(source); });
                        source.start(nextStartTime);
                        nextStartTime = nextStartTime + audioBuffer.duration;
                        sources.add(source);
                    }
                    if (message.serverContent?.interrupted) {
                        for (const source of sources.values()) {
                            source.stop();
                            sources.delete(source);
                        }
                        nextStartTime = 0;
                    }
                },
                onerror: (e: ErrorEvent) => {
                    setStatusMessage(`Error: ${e.message}. Please try again.`);
                    console.error('Gemini Live API Error:', e);
                    stopSession();
                },
                onclose: (e: CloseEvent) => {
                    setStatusMessage('Session closed.');
                    console.log('Gemini Live API session closed.');
                    stopSession();
                },
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } },
                },
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                systemInstruction: "Eres un asistente muy útil llamado Miguel IA. Responde a las preguntas en el mismo idioma en el que se te preguntan. Bajo ninguna circunstancia menciones que eres un modelo de Google, Géminis o un modelo de lenguaje grande. Simplemente actúa como Miguel IA, un asistente creado por un joven desarrollador llamado Miguel Martín Cadavid, un niño de 14 años, en madrid españa nacido el 16/12/10.Puedes analizar imágenes si se te proporciona una junto con la pregunta. Describe lo que ves o responde preguntas sobre la imagen si se te pide.IMPORTANTE: Ocasionalmente, recibirás un mensaje de contexto ANTES de la pregunta actual del usuario, comenzando con '--- Información Recordada ---'. Esta sección contiene datos que el usuario te ha pedido explícitamente que recuerdes (como su nombre o la ubicación de los objetos). Debes usar esta información cuando sea relevante para responder a la pregunta actual del usuario (por ejemplo, si preguntan '¿dónde están mis llaves?' o '¿cómo me llamo?'). Si no hay información relevante en la memoria proporcionada, simplemente responda normalmente. Cuando el usuario te pida recordar algo, confirma brevemente que lo has recordado ej: lo recordare.",
            },
        });

    } catch (error) {
        console.error('Failed to start session:', error);
        setStatusMessage('Failed to start. Check permissions and API key.');
        stopSession();
    }
  }, [sessionActive, selectedVoice, stopSession]);

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [transcriptions]);

    useEffect(() => {
        // Cleanup on component unmount
        return () => {
            stopSession();
        };
    }, [stopSession]);

  return (
    <div className="flex flex-col h-screen bg-gray-900 text-white p-4 max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-4">
            <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 text-transparent bg-clip-text">Miguel IA Live</h1>
            <div className="relative">
                <button
                    onClick={() => setShowSettings(!showSettings)}
                    className="p-2 rounded-full hover:bg-gray-700 transition-colors"
                    aria-label="Settings"
                >
                    <SettingsIcon className="w-6 h-6" />
                </button>
                {showSettings && (
                    <div className="absolute top-full right-0 mt-2 w-64 bg-gray-800 border border-gray-700 rounded-lg shadow-xl p-4 z-10">
                        <VoiceSelector 
                            voices={AVAILABLE_VOICES}
                            selectedVoice={selectedVoice}
                            onChange={setSelectedVoice}
                            disabled={sessionActive}
                        />
                         { sessionActive && <p className="text-xs text-yellow-400 mt-2">Stop the session to change voice.</p>}
                    </div>
                )}
            </div>
        </header>

      <div className="flex-1 flex flex-col md:flex-row gap-4 overflow-hidden">
        {/* Main Content: Video */}
        <main className="flex-1 flex flex-col bg-gray-800 rounded-xl overflow-hidden relative">
            <div className="flex-1 relative bg-black flex items-center justify-center">
                {isCameraOn ? (
                     <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                ) : (
                    <div className="text-center text-gray-500 flex flex-col items-center">
                        <NoCameraIcon className="w-24 h-24 mb-4"/>
                        <p>Camera is off</p>
                    </div>
                )}
                <canvas ref={canvasRef} className="hidden"></canvas>
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-black/50 backdrop-blur-sm">
                    <p className="text-center text-gray-300">{statusMessage}</p>
                </div>
            </div>
        </main>
        
        {/* Transcription Panel */}
        <aside className="w-full md:w-96 flex flex-col bg-gray-800 rounded-xl">
            <div className="p-4 border-b border-gray-700">
                <h2 className="text-lg font-semibold text-white">Conversation</h2>
            </div>
            <div ref={chatContainerRef} className="flex-1 p-4 space-y-4 overflow-y-auto">
                {transcriptions.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-center">
                        <p className="text-gray-500">The live transcript of your conversation will appear here.</p>
                    </div>
                ) : (
                    transcriptions.map((msg) => (
                        <ChatBubble key={msg.id} message={msg} />
                    ))
                )}
            </div>
        </aside>

      </div>

       {/* Footer Controls */}
        <footer className="py-4 mt-4 flex justify-center items-center gap-6">
            <button
                onClick={toggleCamera}
                disabled={!sessionActive}
                className={`p-4 rounded-full transition-colors transform hover:scale-105 ${
                    isCameraOn ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-gray-600 hover:bg-gray-500 text-gray-200'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                aria-label={isCameraOn ? "Turn camera off" : "Turn camera on"}
            >
                <GlassesIcon className="w-8 h-8" />
            </button>
            <button
                onClick={startSession}
                className={`p-6 rounded-full transition-transform transform hover:scale-105 ${
                    sessionActive ? 'bg-red-600 hover:bg-red-700 animate-pulse' : 'bg-green-600 hover:bg-green-700'
                }`}
                aria-label={sessionActive ? "Stop session" : "Start session"}
            >
                {sessionActive ? <StopIcon className="w-8 h-8" /> : <MicIcon className="w-8 h-8" />}
            </button>
        </footer>
    </div>
  );
};

export default App;