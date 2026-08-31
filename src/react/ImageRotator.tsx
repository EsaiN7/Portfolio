import { useEffect, useState } from "react";

export interface RotatorImage {
    src: string;
    alt: string;
    caption: string;
}

interface Props {
    images: RotatorImage[];
    intervalMs?: number;
}

export default function ImageRotator({ images, intervalMs = 5000 }: Props) {
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        if (paused) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        const id = window.setInterval(() => {
            setIndex((i) => (i + 1) % images.length);
        }, intervalMs);

        return () => window.clearInterval(id);
    }, [paused, images.length, intervalMs]);

    const current = images[index];

    return (
        <div
            className="flex w-full flex-col gap-3"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
        >
            <div className="glass relative flex aspect-square w-full flex-col gap-2 rounded-2xl p-3">
                <div className="flex gap-1.5" aria-hidden="true">
                    <span className="size-3 rounded-full bg-[#ff5f57]" />
                    <span className="size-3 rounded-full bg-[#febc2e]" />
                    <span className="size-3 rounded-full bg-[#28c840]" />
                </div>
                <div className="relative flex-1 overflow-hidden rounded-lg">
                    {images.map((img, i) => (
                        <img
                            key={img.src}
                            src={img.src}
                            alt={img.alt}
                            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
                            style={{ opacity: i === index ? 1 : 0 }}
                        />
                    ))}
                </div>
            </div>

            <p
                key={index}
                className="animate-[fade-up_0.4s_ease-out] text-center text-sm text-starlight-dim"
            >
                {current.caption}
            </p>

            <div className="flex items-center justify-center gap-2">
                {images.map((img, i) => (
                    <button
                        key={img.src}
                        type="button"
                        aria-label={`Show image ${i + 1}`}
                        onClick={() => setIndex(i)}
                        className={`size-2.5 rounded-full transition-colors ${
                            i === index
                                ? "bg-nebula-cyan"
                                : "bg-white/20 hover:bg-white/40"
                        }`}
                    />
                ))}
            </div>
        </div>
    );
}
