import { useOutletContext } from "react-router";

interface LayoutContext {
  openComposer: () => void;
}

export function useLayout(): LayoutContext {
  return useOutletContext<LayoutContext>();
}
