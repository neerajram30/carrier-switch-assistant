'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';

interface SidebarContextType {
  isOpen: boolean;
  isMobile: boolean;
  toggle: () => void;
  open: () => void;
  close: () => void;
  setIsOpen: (open: boolean) => void;
}

const defaultContext: SidebarContextType = {
  isOpen: true,
  isMobile: false,
  toggle: () => {},
  open: () => {},
  close: () => {},
  setIsOpen: () => {},
};

const SidebarContext = createContext<SidebarContextType>(defaultContext);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Desktop defaults to open (true), mobile defaults to closed (false)
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(true);
  const [hasUserToggled, setHasUserToggled] = useState<boolean>(false);

  // Synchronize responsive media query after mount to avoid SSR hydration mismatch
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(max-width: 1023px)');

    const updateLayout = () => {
      const mobile = mediaQuery.matches;
      setIsMobile(mobile);
      if (!hasUserToggled) {
        // Desktop is opened by default, mobile is hidden by default
        setIsOpen(!mobile);
      }
    };

    updateLayout();

    try {
      mediaQuery.addEventListener('change', updateLayout);
      return () => mediaQuery.removeEventListener('change', updateLayout);
    } catch {
      // Fallback for older browsers
      mediaQuery.addListener(updateLayout);
      return () => mediaQuery.removeListener(updateLayout);
    }
  }, [hasUserToggled]);

  // Automatically close mobile drawer when navigating to a new route
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (isMobile) {
      setIsOpen(false);
    }
  }

  const toggle = useCallback(() => {
    setHasUserToggled(true);
    setIsOpen((prev) => !prev);
  }, []);

  const open = useCallback(() => {
    setHasUserToggled(true);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setHasUserToggled(true);
    setIsOpen(false);
  }, []);

  return (
    <SidebarContext.Provider
      value={{
        isOpen,
        isMobile,
        toggle,
        open,
        close,
        setIsOpen,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar(): SidebarContextType {
  return useContext(SidebarContext);
}
