/**
 * ViewTransition feature detection with crossfade fallback.
 *
 * Native view transitions (document.startViewTransition) are used when available
 * for smooth page-layer crossfades. When not available (e.g., some browsers /
 * iframes), a CSS-class-based fade fallback is applied instead.
 *
 * Usage:
 *   import { useViewTransition } from '@/hooks/viewTransition';
 *
 *   const { startTransition, isSupported } = useViewTransition();
 *
 *   // Wrap any state update that triggers a navigation/route change
 *   const handleNext = () => {
 *     startTransition(() => {
 *       setCurrentStepIndex(prev => prev + 1);
 *     });
 *   };
 */
export function useViewTransition() {
  const [isSupported, setIsSupported] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setIsSupported(false);
      return;
    }

    const isVTSupported =
      'startViewTransition' in document ||
      // Chrome 111+ / Edge 111+ experimental support
      (window as any).webkitStartViewTransition;

    setIsSupported(!!isVTSupported);
  }, []);

  const startTransition = (fn: () => void) => {
    if (!isSupported) {
      // Fallback: synchronous update with CSS crossfade classes
      document.documentElement.classList.add('view-transition-fallback');
      fn();
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('view-transition-fallback');
      });
      return;
    }

    // Native view transition
    document.startViewTransition(fn);
  };

  return { isSupported, startTransition };
}
