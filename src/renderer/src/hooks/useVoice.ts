import { useEffect, useRef, useState } from 'react'
import { useChatStore } from '@renderer/stores/chatStore'
import { useSettingsStore } from '@renderer/stores/settingsStore'
import { useToastStore } from '@renderer/stores/toastStore'

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.stop()
  }
}

export function useVoice(): {
  recording: boolean
  transcribing: boolean
  toggle(): Promise<void>
} {
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const unmountedRef = useRef(false)

  useEffect(() => {
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      const recorder = recorderRef.current
      recorderRef.current = null
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop()
        } catch {
          // Ignore recorder shutdown failures during unmount.
        }
      }
      const stream = streamRef.current
      streamRef.current = null
      if (stream) stopStream(stream)
      chunksRef.current = []
    }
  }, [])

  async function finishRecording(recorder: MediaRecorder, stream: MediaStream): Promise<void> {
    stopStream(stream)
    if (streamRef.current === stream) streamRef.current = null
    if (recorderRef.current === recorder) recorderRef.current = null
    if (!unmountedRef.current) setRecording(false)

    const chunks = chunksRef.current
    chunksRef.current = []
    const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
    if (unmountedRef.current) return
    if (blob.size === 0) {
      useToastStore.getState().push({ title: 'No audio was recorded.', tone: 'info' })
      return
    }

    setTranscribing(true)
    try {
      const res = await window.nunu.voice.transcribe(
        await blob.arrayBuffer(),
        blob.type || 'audio/webm',
      )
      if (unmountedRef.current) return
      if (res.ok) {
        const text = res.text.trim()
        if (text.length === 0) {
          useToastStore.getState().push({ title: 'No speech was recognized.', tone: 'info' })
        } else {
          const current = useChatStore.getState().draft
          useChatStore
            .getState()
            .setDraft(current.trim() ? current.trimEnd() + ' ' + text : text)
        }
      } else {
        useToastStore.getState().push({ title: res.error, tone: 'error' })
      }
    } catch {
      if (!unmountedRef.current) {
        useToastStore.getState().push({ title: 'Voice input failed.', tone: 'error' })
      }
    } finally {
      if (!unmountedRef.current) setTranscribing(false)
    }
  }

  async function toggle(): Promise<void> {
    try {
      if (recording) {
        const recorder = recorderRef.current
        if (recorder && recorder.state !== 'inactive') {
          recorder.stop()
        }
        setRecording(false)
        return
      }

      const transcription = useSettingsStore.getState().settings.transcription
      if (!transcription.enabled || transcription.model.trim().length === 0) {
        useToastStore.getState().push({
          title: 'Enable push-to-talk transcription in Settings first.',
          tone: 'error',
        })
        return
      }

      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      } catch {
        if (!unmountedRef.current) {
          useToastStore
            .getState()
            .push({ title: 'Microphone access was denied or unavailable.', tone: 'error' })
        }
        return
      }

      if (unmountedRef.current) {
        stopStream(stream)
        return
      }

      streamRef.current = stream
      const recorder = MediaRecorder.isTypeSupported('audio/webm')
        ? new MediaRecorder(stream, { mimeType: 'audio/webm' })
        : new MediaRecorder(stream)
      recorderRef.current = recorder
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        void finishRecording(recorder, stream)
      }
      recorder.start()
      setRecording(true)
    } catch {
      const stream = streamRef.current
      if (stream) stopStream(stream)
      streamRef.current = null
      recorderRef.current = null
      if (!unmountedRef.current) {
        setRecording(false)
        useToastStore.getState().push({ title: 'Voice input failed.', tone: 'error' })
      }
    }
  }

  return { recording, transcribing, toggle }
}
