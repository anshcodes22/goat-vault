// From Uiverse.io by Cobp - https://uiverse.io/Cobp/mighty-pig-13
// MIT License, Copyright (c) Cobp (Fabio Cobb)

import React from 'react';

export const FolderCard = ({ label, hasNotification = false, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-white/[0.03]"
    >
      {/* Fixed visual footprint holding the scaled 240x160 Uiverse 3D folder geometry */}
      <div className="relative w-[100px] h-[72px] flex items-center justify-center">
        <div className="origin-center scale-[0.39] shrink-0">
          <div className="file relative w-60 h-40 cursor-pointer origin-bottom [perspective:1500px] z-10">
            {/* Back plate + left tab (flat dark grey, no shading effects) */}
            <div className="work-5 bg-[#262626] w-full h-full origin-top rounded-2xl rounded-tl-none transition-all ease duration-300 relative after:absolute after:content-[''] after:bottom-[99%] after:left-0 after:w-20 after:h-4 after:bg-[#262626] after:rounded-t-2xl before:absolute before:content-[''] before:-top-[15px] before:left-[75.5px] before:w-4 before:h-4 before:bg-[#262626] before:[clip-path:polygon(0_35%,0%_100%,50%_100%)]" />

            {/* Fanning inner sheet 3 (flat dark grey) */}
            <div className="work-4 absolute inset-1 bg-[#141414] rounded-2xl transition-all ease duration-300 origin-bottom select-none group-hover:[transform:rotateX(-20deg)]" />

            {/* Fanning inner sheet 2 (flat dark grey) */}
            <div className="work-3 absolute inset-1 bg-[#1c1c1c] rounded-2xl transition-all ease duration-300 origin-bottom group-hover:[transform:rotateX(-30deg)]" />

            {/* Fanning inner sheet 1 (flat dark grey) */}
            <div className="work-2 absolute inset-1 bg-[#242424] rounded-2xl transition-all ease duration-300 origin-bottom group-hover:[transform:rotateX(-38deg)]" />

            {/* Front flap + right tab (flat solid dark grey, no gradient or shadow glow) */}
            <div className="work-1 absolute bottom-0 bg-[#2f2f2f] w-full h-[156px] rounded-2xl rounded-tr-none after:absolute after:content-[''] after:bottom-[99%] after:right-0 after:w-[146px] after:h-[16px] after:bg-[#2f2f2f] after:rounded-t-2xl before:absolute before:content-[''] before:-top-[10px] before:right-[142px] before:size-3 before:bg-[#2f2f2f] before:[clip-path:polygon(100%_14%,50%_100%,100%_100%)] transition-all ease duration-300 origin-bottom flex items-end group-hover:[transform:rotateX(-46deg)_translateY(1px)]" />
          </div>
        </div>

        {/* Orange Notification Dot (replaces numeric badges) */}
        {hasNotification && (
          <span
            className="absolute top-0.5 right-0.5 z-20 w-3 h-3 rounded-full bg-[#f97316] ring-2 ring-black"
            aria-label="Notification"
          />
        )}
      </div>

      {/* Folder Name */}
      <span className="mt-1 text-[11px] font-medium leading-tight text-center text-neutral-400 group-hover:text-neutral-100 transition-colors tracking-tight whitespace-nowrap">
        {label}
      </span>
    </button>
  );
};
