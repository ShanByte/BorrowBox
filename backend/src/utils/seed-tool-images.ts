export const SEEDED_TOOL_PRIMARY_IMAGE_URLS: Record<string, string> = {
  "Lawn Mower": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800",
  "Hydraulic Car Jack Kit":
    "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=800",
  "Hammer and Chisel Set":
    "https://images.unsplash.com/photo-1504148455328-c376907d081c?w=800",
  "Angle Grinder": "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?w=800",
  "Tile Cutter Pro": "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=800",
  "Hedge Trimmer": "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800",
  "Cordless Drill Set":
    "https://images.unsplash.com/photo-1504148455328-c376907d081c?w=800",
  "Rotary Hammer Pro":
    "https://images.unsplash.com/photo-1572981779307-38b8cabb2407?w=800",
  "Impact Wrench Set":
    "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=800",
  "Concrete Mixer 120L":
    "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800"
};

export function getSeededToolPrimaryImageUrl(toolName: string): string | null {
  return SEEDED_TOOL_PRIMARY_IMAGE_URLS[toolName] ?? null;
}
