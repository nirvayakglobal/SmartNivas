import React, { useState, useRef } from "react";
import { X, Play, Pause, RotateCcw } from "lucide-react";

const VIDEO_CHAPTERS = [
  { label: "01 • Overview (0:00)", timestampSeconds: 0 },
  { label: "02 • Society Admin Portal (0:10)", timestampSeconds: 10 },
  { label: "03 • Resident Member App (3:10)", timestampSeconds: 190 },
  { label: "04 • Security Guard App (5:00)", timestampSeconds: 300 },
];

export function SmartNivasDemoVideoSection({ isOpen, onClose }) {
  const videoElementReference = useRef(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);

  if (!isOpen) return null;

  const handleTogglePlayPause = () => {
    const videoNode = videoElementReference.current;
    if (!videoNode) return;
    if (videoNode.paused) {
      videoNode.play();
    } else {
      videoNode.pause();
    }
  };

  const handleJumpToChapter = (chapterIndex, timestampSeconds) => {
    const videoNode = videoElementReference.current;
    if (!videoNode) return;
    videoNode.currentTime = timestampSeconds;
    setActiveChapterIndex(chapterIndex);
    videoNode.play();
  };

  const handleRestartVideo = () => {
    const videoNode = videoElementReference.current;
    if (!videoNode) return;
    videoNode.currentTime = 0;
    setActiveChapterIndex(0);
    videoNode.play();
  };

  const handleTimeUpdate = () => {
    const videoNode = videoElementReference.current;
    if (!videoNode) return;
    const currentSeconds = videoNode.currentTime;
    const matchedChapterIndex = VIDEO_CHAPTERS.reduce(
      (bestIndex, chapterItem, itemIndex) =>
        currentSeconds >= chapterItem.timestampSeconds ? itemIndex : bestIndex,
      0
    );
    setActiveChapterIndex(matchedChapterIndex);
  };

  return (
    <div
      id="demo-video"
      data-testid="demo-video-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Smart Nivas Product Demo Video"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        data-testid="demo-video-dialog"
        onClick={(clickEvent) => clickEvent.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-border-subtle shadow-modal overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3 border-b border-border-subtle flex items-center justify-between flex-shrink-0">
          <div>
            <h3 className="font-heading text-base sm:text-lg font-bold text-ink-primary">
              Smart Nivas Product Demo
            </h3>
            <p className="text-xs text-ink-muted">
              Admin Portal, Resident Mobile App &amp; Security Guard Gate App
            </p>
          </div>
          <button
            type="button"
            data-testid="demo-video-close-btn"
            onClick={onClose}
            aria-label="Close demo video"
            className="p-2 rounded-lg border border-border-subtle text-ink-secondary hover:bg-surface-muted hover:text-ink-primary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-black flex-1 min-h-0 flex items-center justify-center">
          <video
            ref={videoElementReference}
            data-testid="demo-video-player"
            src="/smartnivas-demo.mp4"
            controls
            autoPlay
            playsInline
            preload="metadata"
            onPlay={() => setIsVideoPlaying(true)}
            onPause={() => setIsVideoPlaying(false)}
            onEnded={() => setIsVideoPlaying(false)}
            onTimeUpdate={handleTimeUpdate}
            className="w-full max-h-[62vh] aspect-video object-contain"
          />
        </div>

        <div className="px-4 sm:px-5 py-3 bg-surface-base border-t border-border-subtle flex flex-wrap items-center justify-between gap-2.5 flex-shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {VIDEO_CHAPTERS.map((chapterItem, chapterIndex) => {
              const isCurrentChapter = chapterIndex === activeChapterIndex;
              return (
                <button
                  key={chapterItem.label}
                  type="button"
                  data-testid={`demo-video-chapter-${chapterIndex}`}
                  onClick={() =>
                    handleJumpToChapter(
                      chapterIndex,
                      chapterItem.timestampSeconds
                    )
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    isCurrentChapter
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-ink-secondary border-border-subtle hover:border-border-strong"
                  }`}
                >
                  {chapterItem.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="demo-video-play-pause-btn"
              onClick={handleTogglePlayPause}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-semibold"
            >
              {isVideoPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Play
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="demo-video-restart-btn"
              onClick={handleRestartVideo}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-border-subtle text-ink-secondary hover:text-ink-primary text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
