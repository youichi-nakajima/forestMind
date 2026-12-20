import React, { useEffect } from 'react';
import { useI18n } from '../i18n/context';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  X,
  Crosshair,
  Clock,
  GitBranch,
  Layers,
  Volume2,
  VolumeX,
  Sparkles,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { PresentationOrderMode, PresentationStep } from '../types/presentation';

interface PresentationControlsProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onReset: () => void;
  onClose: () => void;
  currentStepIndex: number;
  totalSteps: number;
  currentStep: PresentationStep | null;
  mode: PresentationOrderMode;
  onChangeMode: (mode: PresentationOrderMode) => void;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  autoCenter: boolean;
  onToggleAutoCenter: () => void;
  isSoundEnabled?: boolean;
  onToggleSound?: () => void;
  isSpotlightEnabled?: boolean;
  onToggleSpotlight?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onSeek: (stepIndex: number) => void;
}

export const PresentationControls: React.FC<PresentationControlsProps> = ({
  isPlaying,
  onTogglePlay,
  onNext,
  onPrev,
  onReset,
  onClose,
  currentStepIndex,
  totalSteps,
  currentStep,
  mode,
  onChangeMode,
  speed,
  onChangeSpeed,
  autoCenter,
  onToggleAutoCenter,
  isSoundEnabled = true,
  onToggleSound,
  isSpotlightEnabled = true,
  onToggleSpotlight,
  isFullscreen = false,
  onToggleFullscreen,
  onSeek,
}) => {
  const { t } = useI18n();
  // Global presentation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not trigger if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
        e.preventDefault();
        onNext();
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
        e.preventDefault();
        onPrev();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.code === 'Home') {
        e.preventDefault();
        onReset();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        onToggleFullscreen?.();
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        onToggleSpotlight?.();
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        onToggleAutoCenter();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        onToggleSound?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    onTogglePlay,
    onNext,
    onPrev,
    onClose,
    onReset,
    onToggleFullscreen,
    onToggleSpotlight,
    onToggleAutoCenter,
    onToggleSound,
  ]);

  const progressPercent =
    totalSteps > 1 ? (currentStepIndex / (totalSteps - 1)) * 100 : 0;

  return (
    <div className="presentation-player-wrapper">
      <div className="presentation-player-card">
        {/* Top Info Bar */}
        <div className="player-header">
          <div className="player-node-info">
            <span className="player-step-badge">
              {totalSteps > 0 ? `${currentStepIndex + 1} / ${totalSteps}` : '0 / 0'}
            </span>
            <span className="player-node-title" title={currentStep?.node.text}>
              {currentStep?.node.text || t('presentation.nodeFallback')}
            </span>
            {currentStep?.parentText && (
              <span className="player-parent-hint">
                {t('presentation.parentHint', { text: currentStep.parentText })}
              </span>
            )}
          </div>

          <div className="player-header-actions">
            {/* Mode Selector */}
            <div className="player-mode-selector">
              <button
                type="button"
                className={`player-mode-btn ${mode === 'topic' ? 'active' : ''}`}
                title={t('presentation.modeTopicTitle')}
                onClick={() => onChangeMode('topic')}
              >
                <GitBranch size={13} />
                <span>{t('presentation.modeTopic')}</span>
              </button>
              <button
                type="button"
                className={`player-mode-btn ${mode === 'breadth' ? 'active' : ''}`}
                title={t('presentation.modeBreadthTitle')}
                onClick={() => onChangeMode('breadth')}
              >
                <Layers size={13} />
                <span>{t('presentation.modeBreadth')}</span>
              </button>
              <button
                type="button"
                className={`player-mode-btn ${mode === 'chronological' ? 'active' : ''}`}
                title={t('presentation.modeChronologicalTitle')}
                onClick={() => onChangeMode('chronological')}
              >
                <Clock size={13} />
                <span>{t('presentation.modeChronological')}</span>
              </button>
            </div>

            {/* Close Button */}
            <button
              type="button"
              className="player-close-btn"
              title={t('presentation.closeTitle')}
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Timeline Slider */}
        <div className="player-timeline-container">
          <div className="player-timeline-track">
            <div
              className="player-timeline-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, totalSteps - 1)}
            value={currentStepIndex}
            onChange={e => onSeek(parseInt(e.target.value, 10))}
            className="player-timeline-slider"
            aria-label={t('presentation.seekAria')}
          />
        </div>

        {/* Bottom Control Bar */}
        <div className="player-controls-bottom">
          {/* Left Actions: Restart */}
          <div className="player-ctrl-group left">
            <button
              type="button"
              className="player-btn icon-only"
              title={t('presentation.restartTitle')}
              onClick={onReset}
            >
              <RotateCcw size={15} />
            </button>
          </div>

          {/* Center Actions: Prev, Play/Pause, Next */}
          <div className="player-ctrl-group center">
            <button
              type="button"
              className="player-btn icon-only"
              title={t('presentation.prevTitle')}
              disabled={currentStepIndex <= 0}
              onClick={onPrev}
            >
              <SkipBack size={18} />
            </button>

            <button
              type="button"
              className={`player-btn play-btn ${isPlaying ? 'playing' : ''}`}
              title={isPlaying ? t('presentation.pauseTitle') : t('presentation.playTitle')}
              onClick={onTogglePlay}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} className="play-icon-offset" />}
            </button>

            <button
              type="button"
              className="player-btn icon-only"
              title={t('presentation.nextTitle')}
              disabled={currentStepIndex >= totalSteps - 1}
              onClick={onNext}
            >
              <SkipForward size={18} />
            </button>
          </div>

          {/* Right Actions: Speed, Sound, AutoCenter */}
          <div className="player-ctrl-group right">
            {/* Speed Selector */}
            <div className="player-speed-select-wrap">
              <select
                className="player-speed-select"
                value={speed}
                onChange={e => onChangeSpeed(parseFloat(e.target.value))}
                title={t('presentation.speedTitle')}
              >
                <option value="0.5">{t('presentation.speed05')}</option>
                <option value="1.0">{t('presentation.speed10')}</option>
                <option value="2.0">{t('presentation.speed20')}</option>
                <option value="3.5">{t('presentation.speed35')}</option>
                <option value="5.0">{t('presentation.speed50')}</option>
              </select>
            </div>

            {/* Bubble Pop Sound Toggle */}
            {onToggleSound && (
              <button
                type="button"
                className={`player-btn icon-only ${isSoundEnabled ? 'active' : ''}`}
                title={
                  isSoundEnabled
                    ? t('presentation.soundOnTitle')
                    : t('presentation.soundOffTitle')
                }
                onClick={onToggleSound}
              >
                {isSoundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            )}

            {/* Spotlight Mode Toggle */}
            {onToggleSpotlight && (
              <button
                type="button"
                className={`player-btn icon-only ${isSpotlightEnabled ? 'active' : ''}`}
                title={
                  isSpotlightEnabled
                    ? t('presentation.spotlightOnTitle')
                    : t('presentation.spotlightOffTitle')
                }
                onClick={onToggleSpotlight}
              >
                <Sparkles size={15} />
              </button>
            )}

            {/* Auto Center Toggle */}
            <button
              type="button"
              className={`player-btn icon-only ${autoCenter ? 'active' : ''}`}
              title={
                autoCenter
                  ? t('presentation.autoCenterOnTitle')
                  : t('presentation.autoCenterOffTitle')
              }
              onClick={onToggleAutoCenter}
            >
              <Crosshair size={15} />
            </button>

            {/* Fullscreen Cinema Mode Toggle */}
            {onToggleFullscreen && (
              <button
                type="button"
                className={`player-btn icon-only ${isFullscreen ? 'active' : ''}`}
                title={
                  isFullscreen
                    ? t('presentation.fullscreenExitTitle')
                    : t('presentation.fullscreenEnterTitle')
                }
                onClick={onToggleFullscreen}
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

