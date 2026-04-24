import { useEffect, useRef } from "react";
import { gsap } from "gsap";

export default function ScrollVideo({ src, onReady, onProgress }) {
  const wrapRef = useRef(null);
  const videoRef = useRef(null);
  const onReadyRef = useRef(onReady);
  const onProgressRef = useRef(onProgress);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const video = videoRef.current;
    const wrap = wrapRef.current;
    if (!video || !wrap) return;

    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");

    let objectUrl = null;
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch(src);
        const total = Number(resp.headers.get("content-length")) || 0;
        if (resp.body && total > 0 && onReadyRef.current) {
          const reader = resp.body.getReader();
          const chunks = [];
          let received = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            received += value.length;
            if (onProgressRef.current) onProgressRef.current(received / total);
          }
          const blob = new Blob(chunks, { type: "video/mp4" });
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob);
          video.src = objectUrl;
          video.load();
        } else {
          const blob = await resp.blob();
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob);
          video.src = objectUrl;
          video.load();
        }
      } catch (e) {
        console.error("[ScrollVideo] blob fetch failed, falling back to direct src", e);
        video.src = src;
        video.load();
      }
    })();

    let currentTarget = 0;
    let seekPending = false;
    let rafId = 0;

    const doSeek = () => {
      if (!isFinite(video.duration) || video.duration <= 0) return;
      if (video.seeking) {
        seekPending = true;
        return;
      }
      const clamped = Math.max(0, Math.min(video.duration - 0.05, currentTarget));
      if (Math.abs(video.currentTime - clamped) < 0.02) return;
      try {
        video.currentTime = clamped;
      } catch {
        /* ignore */
      }
    };

    const scheduleSeek = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        doSeek();
      });
    };

    const onSeeked = () => {
      if (seekPending) {
        seekPending = false;
        scheduleSeek();
      }
    };
    video.addEventListener("seeked", onSeeked);

    const onCanPlay = () => {
      if (onReadyRef.current) onReadyRef.current();
      scheduleSeek();
    };
    video.addEventListener("canplay", onCanPlay);
    video.addEventListener("loadedmetadata", onCanPlay);
    video.addEventListener("loadeddata", onCanPlay);
    video.addEventListener("error", () => {
      console.error("[ScrollVideo] error loading", src, video.error);
    });

    const updateFromScroll = () => {
      const dur = video.duration;
      if (!isFinite(dur) || dur <= 0) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
      currentTarget = p * dur;
      scheduleSeek();
    };
    window.addEventListener("scroll", updateFromScroll, { passive: true });
    window.addEventListener("resize", updateFromScroll);
    updateFromScroll();

    const onMove = (e) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const mx = (e.clientX - cx) / cx;
      const my = (e.clientY - cy) / cy;
      gsap.to(wrap, {
        x: mx * -28,
        y: my * -28,
        duration: 1.6,
        ease: "power2.out",
      });
    };
    window.addEventListener("mousemove", onMove);

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      window.removeEventListener("scroll", updateFromScroll);
      window.removeEventListener("resize", updateFromScroll);
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("canplay", onCanPlay);
      video.removeEventListener("loadedmetadata", onCanPlay);
      video.removeEventListener("loadeddata", onCanPlay);
    };
  }, [src]);

  return (
    <div className="video-wrap" ref={wrapRef}>
      <video ref={videoRef} muted playsInline preload="auto" />
    </div>
  );
}
