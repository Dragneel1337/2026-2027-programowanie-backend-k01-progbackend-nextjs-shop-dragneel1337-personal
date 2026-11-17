'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef } from 'react';

export default function Modal({
  title,
  children,
}: Readonly<{
  title: string;
  children: React.ReactNode;
}>) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      dialog.close();
      if (opener?.isConnected) {
        opener.focus();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="image-modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        router.back();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          router.back();
        }
      }}
    >
      <div className="image-modal-body">
        <div className="image-modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="image-modal-close" onClick={() => router.back()}>
            Zamknij
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
