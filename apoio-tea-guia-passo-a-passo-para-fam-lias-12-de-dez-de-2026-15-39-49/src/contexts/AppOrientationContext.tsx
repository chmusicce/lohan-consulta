import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface AppOrientationContextValue {
  landscapeMode: boolean;
  isRotatedPortraitFallback: boolean;
  toggleLandscapeMode: () => void;
  setLandscapeMode: (enabled: boolean) => void;
}

const AppOrientationContext = createContext<AppOrientationContextValue>({
  landscapeMode: false,
  isRotatedPortraitFallback: false,
  toggleLandscapeMode: () => {},
  setLandscapeMode: () => {},
});

export const AppOrientationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [landscapeMode, setLandscapeState] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const updateViewport = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth);
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  const setLandscapeMode = useCallback(async (enabled: boolean) => {
    setLandscapeState(enabled);
    if (typeof window === 'undefined') return;

    const orientationApi = window.screen?.orientation as
      | (ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
          unlock?: () => void;
        })
      | undefined;

    if (enabled) {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        if (orientationApi?.lock) {
          await orientationApi.lock('landscape').catch(() => {});
        }
      } catch {
        // Fallback visual CSS rotaciona a interface automaticamente caso o navegador bloqueie lock()
      }
    } else {
      try {
        orientationApi?.unlock?.();
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
      } catch {
        // Ignora caso não esteja em tela cheia
      }
    }
  }, []);

  const toggleLandscapeMode = useCallback(() => {
    void setLandscapeMode(!landscapeMode);
  }, [landscapeMode, setLandscapeMode]);

  const isRotatedPortraitFallback = landscapeMode && isPortraitViewport;

  useEffect(() => {
    document.body.classList.toggle('app-landscape-locked', landscapeMode);
    return () => {
      document.body.classList.remove('app-landscape-locked');
    };
  }, [landscapeMode]);

  return (
    <AppOrientationContext.Provider
      value={{
        landscapeMode,
        isRotatedPortraitFallback,
        toggleLandscapeMode,
        setLandscapeMode,
      }}
    >
      {children}
    </AppOrientationContext.Provider>
  );
};

export function useAppOrientation() {
  return useContext(AppOrientationContext);
}
