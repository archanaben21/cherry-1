
import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ArrowLeft,
  RefreshCw,
  CameraOff
} from 'lucide-react';

export default function CameraPage({ onCapture, onBack }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('user');
  const [cameraError, setCameraError] = useState('');
  const [isStarting, setIsStarting] = useState(true);
  const [isCapturing, setIsCapturing] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      setIsStarting(true);
      setCameraError('');

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'Camera access is not supported here. Open CHERRY using HTTPS or a supported browser.'
          );
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          }
        });

        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (error) {
        console.error('Camera could not start:', error);

        if (!cancelled) {
          setCameraError(
            error.name === 'NotAllowedError'
              ? 'Camera permission was denied. Please allow camera access in your browser settings.'
              : error.name === 'NotFoundError'
                ? 'No camera was found on this device.'
                : error.message || 'Could not open your camera.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsStarting(false);
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [facingMode]);

  function switchCamera() {
    setFacingMode(current =>
      current === 'user' ? 'environment' : 'user'
    );
  }

  async function capturePhoto() {
    const video = videoRef.current;

    if (!video || !video.videoWidth || isCapturing) return;

    setIsCapturing(true);

    try {
      const canvas = document.createElement('canvas');

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext('2d');

      if (!context) {
        throw new Error('Could not prepare your photo.');
      }

      // Mirror the front-camera preview in the captured image.
      if (facingMode === 'user') {
        context.translate(canvas.width, 0);
        context.scale(-1, 1);
      }

      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          result => {
            if (result) resolve(result);
            else reject(new Error('Could not capture your photo.'));
          },
          'image/jpeg',
          0.92
        );
      });

      const file = new File(
        [blob],
        `cherry-photo-${Date.now()}.jpg`,
        { type: 'image/jpeg' }
      );

      onCapture?.(file);
    } catch (error) {
      console.error('Photo capture failed:', error);
      alert(error.message || 'Could not capture your photo.');
    } finally {
      setIsCapturing(false);
    }
  }

  return (
    <main className="cherry-camera-page">

      <header className="cherry-camera-header">
        <button
          type="button"
          className="cherry-camera-back"
          onClick={onBack}
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <span>CHERRY CAMERA</span>
          <h1>Capture a moment</h1>
        </div>

        <button
          type="button"
          className="cherry-camera-switch"
          onClick={switchCamera}
          disabled={isStarting || Boolean(cameraError)}
          aria-label="Switch camera"
          title="Switch camera"
        >
          <RefreshCw size={20} />
        </button>
      </header>

      <section className="cherry-camera-content">

        <div className="cherry-camera-view">

          {cameraError ? (
            <div className="cherry-camera-message">
              <CameraOff size={42} />
              <h2>Camera unavailable</h2>
              <p>{cameraError}</p>

              <button
                type="button"
                className="cherry-camera-secondary"
                onClick={() => setFacingMode(current =>
                  current === 'user' ? 'environment' : 'user'
                )}
              >
                Try another camera
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                className={
                  facingMode === 'user'
                    ? 'cherry-camera-video mirrored'
                    : 'cherry-camera-video'
                }
                autoPlay
                playsInline
                muted
              />

              {isStarting && (
                <div className="cherry-camera-loading">
                  <Camera size={35} />
                  <p>Opening your camera...</p>
                </div>
              )}
            </>
          )}

        </div>

        <div className="cherry-camera-controls">
          <p>
            {facingMode === 'user'
              ? 'Front camera'
              : 'Rear camera'}
          </p>

          <button
            type="button"
            className="cherry-camera-capture"
            onClick={capturePhoto}
            disabled={isStarting || Boolean(cameraError) || isCapturing}
          >
            <span>
              <Camera size={25} />
            </span>

            {isCapturing ? 'Capturing...' : 'Capture Photo'}
          </button>

          <small>
            Your photo will be shown on the next page.
          </small>
        </div>

      </section>
    </main>
  );
}
