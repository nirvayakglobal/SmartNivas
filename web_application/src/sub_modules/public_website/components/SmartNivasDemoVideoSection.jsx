import React, { useState, useRef } from "react";
import { Play, Pause, Video, RotateCcw } from "lucide-react";

const VIDEO_CHAPTERS = [
  { label: "01 • Intro & Overview (0:00)", timestampSeconds: 0 },
  { label: "02 • Society Admin Portal (0:10)", timestampSeconds: 10 },
  { label: "03 • Resident Member App (3:10)", timestampSeconds: 190 },
  { label: "04 • Security Guard App (5:00)", timestampSeconds: 300 },
];

export function SmartNivasDemoVideoSection() {
  const videoElementReference = useRef(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);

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
    <section
      id="demo-video"
      className="bg-ink-primary text-white py-20 lg:py-24 relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Demo Context & Chapter Jump Controls */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/20 border border-primary-accent/40 text-blue-200 text-xs font-semibold uppercase tracking-wider">
              <Video className="w-3.5 h-3.5" />
              Product Demo Video
            </div>

            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Watch Smart Nivas in action
            </h2>

            <p className="text-slate-300 text-base leading-relaxed">
              Watch how the{" "}
              <strong className="text-white font-semibold">
                Security Guard Gate App
              </strong>
              ,{" "}
              <strong className="text-white font-semibold">
                Resident Member Mobile App
              </strong>
              , and{" "}
              <strong className="text-white font-semibold">
                Society Admin Portal
              </strong>{" "}
              work together in real time.
            </p>

            {/* Primary Playback Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlayPause}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-primary hover:bg-primary-hover text-white text-sm font-semibold shadow-floating transition-colors"
              >
                {isVideoPlaying ? (
                  <>
                    <Pause className="w-4 h-4" /> Pause Demo
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" /> Play Demo Video
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRestartVideo}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors"
              >
                <RotateCcw className="w-4 h-4" /> Restart
              </button>
            </div>

            {/* Chapter Quick-Jump Pills */}
            <div className="pt-2 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Jump to Section
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VIDEO_CHAPTERS.map((chapterItem, chapterIndex) => {
                  const isCurrentChapter = chapterIndex === activeChapterIndex;
                  return (
                    <button
                      key={chapterItem.label}
                      type="button"
                      onClick={() =>
                        handleJumpToChapter(
                          chapterIndex,
                          chapterItem.timestampSeconds
                        )
                      }
                      className={`text-left px-3 py-2 rounded-md border text-xs font-semibold transition-all ${
                        isCurrentChapter
                          ? "bg-primary/25 border-primary-accent text-white"
                          : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {chapterItem.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Built-In 16:9 HTML5 Video Player */}
          <div className="lg:col-span-7">
            <div className="rounded-xl bg-slate-900 border border-white/15 shadow-modal overflow-hidden">
              <video
                ref={videoElementReference}
                src="/smartnivas-demo.mp4"
                controls
                playsInline
                preload="metadata"
                onPlay={() => setIsVideoPlaying(true)}
                onPause={() => setIsVideoPlaying(false)}
                onEnded={() => setIsVideoPlaying(false)}
                onTimeUpdate={handleTimeUpdate}
                className="w-full aspect-video bg-black object-contain"
              >
                Your browser does not support HTML5 video playback.
              </video>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
