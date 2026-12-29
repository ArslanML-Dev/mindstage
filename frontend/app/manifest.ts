import type { MetadataRoute } from "next";

/** Lets a phone or a classroom board keep MindStage on its home screen and open it without browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MindStage", short_name: "MindStage", description: "Bring the spark back to class: lessons drawn for the classroom board, and revision made from what you missed.",
    start_url: "/", display: "standalone", background_color: "#d2dcd1", theme_color: "#17665d",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "My progress", url: "/me" }, { name: "Join a class", url: "/join" }, { name: "Present a topic", url: "/board" }],
  };
}
