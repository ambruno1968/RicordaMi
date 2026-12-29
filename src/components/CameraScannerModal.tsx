import React, { useEffect, useRef, useState } from 'react'
import { Camera, X, RotateCw, Upload, AlertCircle, Loader2 } from 'lucide-react'

interface CameraScannerModalProps {
  isOpen: boolean
  onClose: () => void
  onCapture: (file: File) => void
  onFallbackFilePicker: () => void
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  onFallbackFilePicker,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [isStarting, setIsStarting] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)

  function stopStream() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  useEffect(() => {
    if (!isOpen) {
      stopStream()
      return
    }

    let cancelled = false

    async function startCamera() {
      setIsStarting(true)
      setError(null)
      stopStream()

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) {
          setError(
            'Questo browser non supporta l’accesso diretto alla fotocamera. Usa il pulsante per scegliere una foto o aprire la fotocamera di sistema.'
          )
          setIsStarting(false)
        }
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        })

        if (cancelled) {
          for (const track of stream.getTracks()) track.stop()
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
      } catch (err: any) {
        if (cancelled) return
        const name = err?.name || ''
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setError(
            'Permesso fotocamera negato. Abilita l’accesso alla fotocamera nelle impostazioni del browser/tablet oppure carica una foto da file.'
          )
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setError('Nessuna fotocamera rilevata su questo dispositivo.')
        } else {
          setError(
            'Impossibile avviare la fotocamera in diretta. Riprova o seleziona un’immagine dal dispositivo.'
          )
        }
      } finally {
        if (!cancelled) setIsStarting(false)
      }
    }

    startCamera()

    return () => {
      cancelled = true
      stopStream()
    }
  }, [isOpen, facingMode])

  if (!isOpen) return null

  function handleSnap() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return

    setIsCapturing(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        setError('Impossibile catturare il fotogramma.')
        setIsCapturing(false)
        return
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      const now = new Date()
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
        now.getDate()
      ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`

      canvas.toBlob(
        (blob) => {
          setIsCapturing(false)
          if (!blob) {
            setError('Errore durante la creazione della foto.')
            return
          }
          const file = new File([blob], `scansione_${stamp}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          })
          stopStream()
          onCapture(file)
          onClose()
        },
        'image/jpeg',
        0.9
      )
    } catch {
      setIsCapturing(false)
      setError('Errore durante lo scatto della foto.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-black/95 text-white animate-in fade-in duration-150 safe-top safe-bottom"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/60 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-5 h-5 text-violet-400 shrink-0" />
          <span className="text-sm sm:text-base font-extrabold truncate">
            Scansiona documento
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer"
            title="Cambia fotocamera (posteriore / anteriore)"
          >
            <RotateCw className="w-4 h-4" />
            <span className="hidden sm:inline">Cambia</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopStream()
              onClose()
            }}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="Chiudi fotocamera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Viewfinder */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-black">
        {isStarting && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/80 text-white">
            <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
            <span className="text-sm font-bold">Avvio fotocamera...</span>
          </div>
        )}

        {error ? (
          <div className="max-w-md mx-4 p-5 rounded-2xl bg-slate-900 border border-white/15 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-sm font-medium text-slate-200 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => {
                stopStream()
                onClose()
                onFallbackFilePicker()
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-extrabold transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Apri da file / sistema</span>
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-contain"
            />
            {/* Cornice guida documento */}
            <div className="pointer-events-none absolute inset-6 sm:inset-10 border-2 border-dashed border-white/50 rounded-2xl" />
          </>
        )}
      </div>

      {/* Controls */}
      {!error && (
        <div className="px-4 py-4 bg-black/80 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopStream()
              onClose()
              onFallbackFilePicker()
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Da file</span>
          </button>

          <button
            type="button"
            disabled={isStarting || isCapturing}
            onClick={handleSnap}
            className="w-16 h-16 rounded-full bg-white text-black hover:bg-violet-100 active:scale-95 transition flex items-center justify-center shadow-lg ring-4 ring-violet-500/70 cursor-pointer disabled:opacity-50"
            title="Scatta foto"
            aria-label="Scatta foto"
          >
            {isCapturing ? (
              <Loader2 className="w-6 h-6 animate-spin text-violet-700" />
            ) : (
              <Camera className="w-7 h-7 text-violet-700" />
            )}
          </button>

          <div className="w-[82px]" aria-hidden="true" />
        </div>
      )}
    </div>
  )
}
