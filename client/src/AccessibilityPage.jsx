import React, { useEffect, useId, useRef, useState } from 'react'
import { CheckCircle2, Ear, Eye, Minus, Pause, Play, Plus, RotateCcw, Type, Volume2 } from 'lucide-react'
import { THEME_COLORS } from './ThemeColorDropdown'
import './accessibility.css'

const sizes = [
  { value: 100, label: '100% Default' },
  { value: 125, label: '125% Large' },
  { value: 150, label: '150% Very Large' },
  { value: 200, label: '200% Maximum' }
]
const spacings = [
  { value: 'normal', label: 'Normal', lineSpacing: 1.5, letterSpacing: 0, letterSpacingEm: 0 },
  { value: 'relaxed', label: 'Relaxed', lineSpacing: 1.8, letterSpacing: 0.5, letterSpacingEm: 0.04 },
  { value: 'wide', label: 'Wide', lineSpacing: 2, letterSpacing: 1, letterSpacingEm: 0.08 }
]
const themes = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'contrast', label: 'High Contrast' }
]
const paletteLabels = { navy: 'Indigo Blue', emerald: 'Forest Green', plum: 'Royal Purple', teal: 'Ocean Teal' }
const palettes = THEME_COLORS.map(theme => ({ value: theme.id, label: paletteLabels[theme.id], color: theme.colors[0] }))
const speeds = [0.75, 1, 1.25, 1.5]
const sampleText = 'Zero Trust Architecture verifies every user, device, and request before granting access.'

function OptionGroup({ label, options, value, onChange, className = '' }) {
  const refs = useRef([])
  const selectedIndex = options.findIndex(option => option.value === value)
  const handleKeyDown = (event, index) => {
    let next
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % options.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + options.length) % options.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    else return
    event.preventDefault()
    onChange(options[next])
    refs.current[next]?.focus()
  }
  return (
    <div className={`a11y-options ${className}`} role="radiogroup" aria-label={label} style={{ '--a11y-columns': options.length }}>
      {options.map((option, index) => (
        <button key={option.value} type="button" role="radio" aria-checked={option.value === value}
          tabIndex={index === (selectedIndex < 0 ? 0 : selectedIndex) ? 0 : -1}
          ref={element => { refs.current[index] = element }}
          onKeyDown={event => handleKeyDown(event, index)} onClick={() => onChange(option)}>
          {option.color && <span className="a11y-palette-dot" style={{ backgroundColor: option.color }} aria-hidden="true" />}
          {option.label}
        </button>
      ))}
    </div>
  )
}

function Switch({ label, checked, onChange, disabled = false, description }) {
  const descriptionId = useId()
  return (
    <div className="a11y-switch-item">
      <button type="button" className="a11y-switch-row" role="switch" aria-checked={checked}
        aria-describedby={description ? descriptionId : undefined} disabled={disabled} onClick={onChange}>
        <span>{label}</span>
        <span className="ae-control-switch" aria-hidden="true"><span /></span>
      </button>
      {description && <p id={descriptionId} className="a11y-switch-description">{description}</p>}
    </div>
  )
}

function Stepper({ label, value, min, max, step, suffix, onChange }) {
  const change = direction => onChange(Math.min(max, Math.max(min, Number((value + direction * step).toFixed(2)))))
  return (
    <div className="a11y-stepper">
      <span>{label}</span>
      <div className="a11y-stepper-controls">
        <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => change(-1)}><Minus size={15} aria-hidden="true" /></button>
        <output aria-label={`${label} value`}>{value.toFixed(suffix === 'em' ? 2 : 1)}{suffix}</output>
        <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => change(1)}><Plus size={15} aria-hidden="true" /></button>
      </div>
    </div>
  )
}

function NumberSelect({ label, value, values, onChange, suffix = '' }) {
  const current = Number(value)
  return (
    <label>{label}
      <select value={current} onChange={event => onChange(Number(event.target.value))}>
        {!values.includes(current) && <option value={current}>{current}{suffix}</option>}
        {values.map(item => <option key={item} value={item}>{item}{suffix}</option>)}
      </select>
    </label>
  )
}

export default function AccessibilityPage({ prefs, updatePrefs, speechPrefs, updateSpeechPrefs, themeColor, updateThemeColor, notify, syncStatus }) {
  const [voices, setVoices] = useState([])
  const [reading, setReading] = useState(false)
  const [paused, setPaused] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [voiceHelpOpen, setVoiceHelpOpen] = useState(false)
  const speechSession = useRef(0)
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  const letterSpacing = Number.isFinite(prefs.letterSpacingEm) ? prefs.letterSpacingEm : Number((Number(prefs.letterSpacing) / 13).toFixed(2))
  const spacing = spacings.find(option => option.lineSpacing === Number(prefs.lineSpacing) && option.letterSpacingEm === letterSpacing)
  const selectedVoice = voices.find(voice => voice.voiceURI === speechPrefs.voice)

  useEffect(() => {
    if (!speechSupported) return undefined
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices())
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
    return () => {
      speechSession.current += 1
      window.speechSynthesis.cancel()
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
    }
  }, [speechSupported])

  useEffect(() => {
    if (!reading || paused) return undefined
    const timer = window.setInterval(() => setElapsed(current => current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [reading, paused])

  const stopPreview = () => {
    speechSession.current += 1
    if (speechSupported) window.speechSynthesis.cancel()
    setReading(false)
    setPaused(false)
  }
  const playPreview = (settings = speechPrefs) => {
    if (!speechSupported) {
      notify('Speech playback is not available in this browser')
      return
    }
    const session = ++speechSession.current
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(sampleText)
    utterance.rate = Number(settings.rate)
    utterance.pitch = Number(settings.pitch)
    utterance.volume = Number(settings.volume)
    const voice = voices.find(item => item.voiceURI === settings.voice)
    if (voice) utterance.voice = voice
    utterance.onend = () => { if (speechSession.current === session) { setReading(false); setPaused(false) } }
    utterance.onerror = event => {
      if (speechSession.current !== session) return
      setReading(false)
      setPaused(false)
      notify(`Speech playback error: ${event.error}`)
    }
    setElapsed(0)
    setReading(true)
    setPaused(false)
    window.speechSynthesis.speak(utterance)
  }
  const changeSpeech = changes => {
    updateSpeechPrefs(changes)
    if (reading && !('readingAloud' in changes)) playPreview({ ...speechPrefs, ...changes })
  }
  const togglePlayback = () => {
    if (!reading) return playPreview()
    if (paused) window.speechSynthesis.resume()
    else window.speechSynthesis.pause()
    setPaused(!paused)
  }
  const reset = () => {
    stopPreview()
    const saved = updatePrefs({
      fontScale: 100, lineSpacing: 1.5, letterSpacing: 0, letterSpacingEm: 0, wordSpacing: 0, theme: 'light',
      underlineLinks: false, focusBorders: false, reduceMotion: false, keyboardPrompts: false,
      audioDescriptions: false, colorVision: 'none', themeColor: 'navy',
      speech: { readingAloud: true, rate: 1, pitch: 1, volume: 1, voice: '' }
    })
    if (saved) notify('Preferences reset to default.')
  }
  const status = {
    idle: 'Changes apply instantly.',
    saving: 'Saving preferences...',
    synced: 'Preferences saved and synced across all devices.',
    local: 'Preferences saved on this device. Profile sync is unavailable.',
    error: 'Preferences could not be saved.'
  }[syncStatus] || 'Changes apply instantly.'

  return (
    <div className="a11y-page">
      <header className="a11y-heading">
        <h1>Accessibility Preferences</h1>
        <p>Personalize your learning experience. Changes apply instantly.</p>
      </header>
      <div className="a11y-layout">
        <div className="a11y-column">
          <section className="a11y-card" aria-labelledby="a11y-text-title">
            <h2 id="a11y-text-title"><Type size={17} aria-hidden="true" /> Text &amp; Typography</h2>
            <div className="a11y-section">
              <h3>Text Size</h3>
              <OptionGroup label="Text size" options={sizes} value={Number(prefs.fontScale)} onChange={option => updatePrefs({ fontScale: option.value })} />
              {!sizes.some(option => option.value === Number(prefs.fontScale)) && <p className="a11y-note">Current: {prefs.fontScale}%</p>}
            </div>
            <div className="a11y-section">
              <h3>Spacing &amp; Layout</h3>
              <OptionGroup label="Spacing and layout" options={spacings} value={spacing?.value}
                onChange={option => updatePrefs({ lineSpacing: option.lineSpacing, letterSpacing: option.letterSpacing, letterSpacingEm: option.letterSpacingEm })} />
              <div className="a11y-steppers">
                <Stepper label="Line Height" value={Number(prefs.lineSpacing)} min={1.2} max={2.2} step={0.1} suffix="x" onChange={value => updatePrefs({ lineSpacing: value })} />
                <Stepper label="Letter Spacing" value={letterSpacing} min={0} max={0.23} step={0.01} suffix="em" onChange={value => updatePrefs({ letterSpacingEm: value, letterSpacing: Number((value * 13).toFixed(2)) })} />
              </div>
              <details className="a11y-advanced">
                <summary>More spacing options</summary>
                <div className="a11y-fields"><NumberSelect label="Word spacing" value={prefs.wordSpacing} values={[0, 1, 2, 3, 4, 5, 6, 7, 8]} suffix="px" onChange={value => updatePrefs({ wordSpacing: value })} /></div>
              </details>
            </div>
          </section>

          <section className="a11y-card" aria-labelledby="a11y-visual-title">
            <h2 id="a11y-visual-title"><Eye size={17} aria-hidden="true" /> Visual Preferences &amp; Themes</h2>
            <div className="a11y-section">
              <div className="a11y-section-heading"><h3>Display Mode</h3><span>Designed for WCAG 2.2 AA contrast</span></div>
              <OptionGroup label="Display mode" options={themes} value={prefs.theme} onChange={option => updatePrefs({ theme: option.value })} />
            </div>
            <div className="a11y-section">
              <h3>Palette Accent</h3>
              <OptionGroup label="Palette accent" className="a11y-palette-options" options={palettes} value={themeColor} onChange={option => updateThemeColor(option.value)} />
              {prefs.theme === 'contrast' && <p className="a11y-note">High contrast mode retains its own colors.</p>}
            </div>
            <div className="a11y-inline-switches">
              <Switch label="Underline Links" checked={Boolean(prefs.underlineLinks)} onChange={() => updatePrefs({ underlineLinks: !prefs.underlineLinks })} />
              <Switch label="High Contrast Focus Borders" checked={Boolean(prefs.focusBorders)} onChange={() => updatePrefs({ focusBorders: !prefs.focusBorders })} />
              <label className="a11y-select-row">Color Blindness Mode
                <select value={prefs.colorVision} onChange={event => updatePrefs({ colorVision: event.target.value })}>
                  <option value="none">None (Default)</option>
                  <option value="protanopia">Protanopia</option>
                  <option value="deuteranopia">Deuteranopia</option>
                  <option value="tritanopia">Tritanopia</option>
                </select>
              </label>
              <p className="a11y-note">Adjusts status colors; labels remain visible.</p>
            </div>
          </section>
        </div>

        <aside className="a11y-column a11y-preview-column" aria-label="Preview and assistive tools">
          <section className="a11y-card a11y-preview" aria-labelledby="a11y-preview-title">
            <div className="a11y-card-heading">
              <h2 id="a11y-preview-title"><Eye size={17} aria-hidden="true" /> Live Preview</h2>
              <span className="a11y-live-badge">Live</span>
            </div>
            <div className="a11y-sample">
              <h3>Zero Trust Architecture</h3>
              <p>{sampleText}</p>
            </div>
            <div className="a11y-preview-controls">
              <button type="button" className="a11y-read-button" onClick={() => reading ? stopPreview() : playPreview()} disabled={!speechSupported}>
                <Volume2 size={16} aria-hidden="true" /> {reading ? 'Stop preview' : 'Read preview aloud'}
              </button>
              <label>Voice
                <select value={speechPrefs.voice} onChange={event => changeSpeech({ voice: event.target.value })} disabled={!speechSupported}>
                  <option value="">System default</option>
                  {speechPrefs.voice && !selectedVoice && <option value={speechPrefs.voice}>Saved voice (unavailable)</option>}
                  {voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
                </select>
              </label>
              <label>Speed
                <select value={Number(speechPrefs.rate)} onChange={event => changeSpeech({ rate: Number(event.target.value) })} disabled={!speechSupported}>
                  {!speeds.includes(Number(speechPrefs.rate)) && <option value={speechPrefs.rate}>{speechPrefs.rate}x</option>}
                  {speeds.map(speed => <option key={speed} value={speed}>{speed.toFixed(2).replace(/0$/, '')}x</option>)}
                </select>
              </label>
            </div>
            <div className="a11y-audio-bar">
              <button type="button" className="a11y-play-button" onClick={togglePlayback} disabled={!speechSupported} aria-label={!reading ? 'Play preview' : paused ? 'Resume preview' : 'Pause preview'}>
                {reading && !paused ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              </button>
              <span>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span>
              <progress aria-label="Speech playback in progress" {...(reading ? {} : { value: 0 })} max="1" />
              <span>Duration unavailable</span>
              <Volume2 size={16} aria-label="Speech volume" />
            </div>
            {!speechSupported && <p className="a11y-note">Speech playback is not supported in this browser.</p>}
            <a href="#a11y-voices-help" className="a11y-voices-link" onClick={() => setVoiceHelpOpen(true)}>Manage installed voices ({voices.length})</a>
            {voiceHelpOpen && <p id="a11y-voices-help" className="a11y-note" role="status">Manage voices in your device&apos;s speech or accessibility settings, then return to this page.</p>}
            <details className="a11y-advanced">
              <summary>More speech options</summary>
              <div className="a11y-fields">
                <NumberSelect label="Pitch" value={speechPrefs.pitch} values={Array.from({ length: 16 }, (_, index) => (index + 5) / 10)} onChange={value => changeSpeech({ pitch: value })} />
                <NumberSelect label="Volume" value={speechPrefs.volume} values={Array.from({ length: 11 }, (_, index) => index / 10)} onChange={value => changeSpeech({ volume: value })} />
              </div>
            </details>
          </section>

          <section className="a11y-card a11y-tools" aria-labelledby="a11y-tools-title">
            <h2 id="a11y-tools-title"><Ear size={17} aria-hidden="true" /> Audio &amp; Assistive Tools</h2>
            <Switch label="Screen Reader & Text-to-Speech" checked={Boolean(speechPrefs.readingAloud)} disabled={!speechSupported} onChange={() => changeSpeech({ readingAloud: !speechPrefs.readingAloud })} description="Reads lesson text aloud; device screen readers are managed separately." />
            <Switch label="Audio Descriptions for Video" checked={Boolean(prefs.audioDescriptions)} onChange={() => updatePrefs({ audioDescriptions: !prefs.audioDescriptions })}
              description={prefs.audioDescriptions ? 'Preference enabled. Video description tracks are not currently provided or played.' : 'Video description tracks are not currently provided.'} />
            <Switch label="Reduce Motion & Animations" checked={Boolean(prefs.reduceMotion)} onChange={() => updatePrefs({ reduceMotion: !prefs.reduceMotion })} description="Minimize interface animations and transitions." />
            <Switch label="Keyboard Navigation Prompts" checked={Boolean(prefs.keyboardPrompts)} onChange={() => updatePrefs({ keyboardPrompts: !prefs.keyboardPrompts })} description="Show available keyboard shortcuts." />
          </section>
          <footer className="a11y-footer">
            <span role="status"><CheckCircle2 size={17} aria-hidden="true" /> {status}</span>
            <button type="button" onClick={reset}><RotateCcw size={15} aria-hidden="true" /> Reset to default</button>
          </footer>
        </aside>
      </div>
    </div>
  )
}
