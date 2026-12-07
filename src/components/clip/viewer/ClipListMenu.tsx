
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { EllipsisHorizontalIcon, PlayIcon } from '@heroicons/react/24/outline';
import { useOverlayHistory } from '@/shared/motion/useOverlayHistory';

export default function ClipListMenu({ onPlayAll, className }: { onPlayAll: () => void; className: string }) {
  return (
    <Menu>
      {({ open, close }) => (
        <>
          <MenuButton type="button" aria-label="클립 목록 더보기" className={className}>
            <EllipsisHorizontalIcon className="size-5" aria-hidden="true" />
          </MenuButton>
          <ClipListMenuItems open={open} close={close} onPlayAll={onPlayAll} />
        </>
      )}
    </Menu>
  );
}

function ClipListMenuItems({ open, close, onPlayAll }: { open: boolean; close: () => void; onPlayAll: () => void }) {
  useOverlayHistory(open, close);
  return (
    <MenuItems anchor="bottom end" modal={false} data-overlay-layer
      className="z-[90] rounded-lg border border-light-primary/25 bg-white p-1 shadow-lg [--anchor-gap:4px] dark:border-dark-primary/25 dark:bg-gray-800">
      <MenuItem>
        <button type="button" onClick={onPlayAll}
          className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-sm text-light-text data-[focus]:bg-light-primary/15 dark:text-dark-text dark:data-[focus]:bg-dark-primary/20">
          <PlayIcon className="size-4" aria-hidden="true" />
          이 곡 클립 모두 재생
        </button>
      </MenuItem>
    </MenuItems>
  );
}
