import { useState, useRef, useCallback, useEffect } from 'react';

export interface CameraHook {
  isStreaming: boolean;
  isRecording: boolean;
  recordingDuration: number;
  videoRef: React.RefObject<HTMLVideoElement>;
  capturedPhoto: File | null;
  photoPreviewUrl: string | null;
  recordedVideo: File | null;
  videoPreviewUrl: string | null;
  error: string | null;
  startCamera: (facingMode?: 'user' | 'environment') => Promise<void>;
  stopCamera: () => void;
  takePhoto: () => void;
  startVideoRecording: () => void;
  stopVideoRecording: () => void;
  resetCaptures: () => void;
}

export const useCamera = (): CameraHook => {
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingDuration, setRecordingDuration] = useState<number>(0);
  const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [recordedVideo, setRecordedVideo] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);

  const startCamera = useCallback(async (facingMode: 'user' | 'environment' = 'environment') => {
    setError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera device access is not supported in this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsStreaming(true);
    } catch (err: any) {
      // If audio fails or facingMode fails, fallback to simple video
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
        setIsStreaming(true);
      } catch (fallbackErr: any) {
        setError(fallbackErr.message || 'Camera permission denied or camera unavailable.');
        setIsStreaming(false);
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  }, []);

  const takePhoto = useCallback(() => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `evidence_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const url = URL.createObjectURL(blob);
        setCapturedPhoto(file);
        setPhotoPreviewUrl(url);
        stopCamera();
      }
    }, 'image/jpeg', 0.9);
  }, [stopCamera]);

  const startVideoRecording = useCallback(() => {
    if (!streamRef.current) return;
    chunksRef.current = [];

    const options = { mimeType: 'video/webm;codecs=vp8,opus' };
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(streamRef.current, options);
    } catch (e) {
      recorder = new MediaRecorder(streamRef.current);
    }

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const file = new File([blob], `evidence_${Date.now()}.webm`, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      setRecordedVideo(file);
      setVideoPreviewUrl(url);
      setIsRecording(false);
      clearInterval(timerRef.current);
      stopCamera();
    };

    recorder.start(1000);
    mediaRecorderRef.current = recorder;
    setIsRecording(true);
    setRecordingDuration(0);

    timerRef.current = setInterval(() => {
      setRecordingDuration((prev) => prev + 1);
    }, 1000);
  }, [stopCamera]);

  const stopVideoRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const resetCaptures = useCallback(() => {
    setCapturedPhoto(null);
    setPhotoPreviewUrl(null);
    setRecordedVideo(null);
    setVideoPreviewUrl(null);
    setRecordingDuration(0);
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      clearInterval(timerRef.current);
    };
  }, [stopCamera]);

  return {
    isStreaming,
    isRecording,
    recordingDuration,
    videoRef,
    capturedPhoto,
    photoPreviewUrl,
    recordedVideo,
    videoPreviewUrl,
    error,
    startCamera,
    stopCamera,
    takePhoto,
    startVideoRecording,
    stopVideoRecording,
    resetCaptures,
  };
};
