export type ProjectStage = "ready" | "active" | "early" | "concept";
export type PreviewKind = "phone-pc" | "browser" | "terminal" | "code" | "shortcut";
export type PreviewTone = "sage" | "sand" | "lavender";

export const stageLabels: Record<ProjectStage, string> = {
  ready: "Ready",
  active: "Active",
  early: "Early",
  concept: "Concept",
};

export const stageLegend: { stage: ProjectStage; label: string; hint: string }[] = [
  { stage: "ready", label: "Ready", hint: "Installable, working software" },
  { stage: "active", label: "Active", hint: "Under active development" },
  { stage: "early", label: "Early", hint: "Usable, still rough" },
  { stage: "concept", label: "Concept", hint: "Idea, not built yet" },
];

export type ProjectGalleryItem = { src: string; caption: string };

export type Project = {
  slug: string;
  name: string;
  summary: string;
  tags: string[];
  stage: ProjectStage;
  stageNote?: string;
  previewKind: PreviewKind;
  tone: PreviewTone;
  screenshot?: string;
  gallery?: ProjectGalleryItem[];
  releaseUrl?: string;
  docsUrl?: string;
  repoUrl: string;
  reasonTitle: [string, string];
  reasonBody: [string, string];
  featured?: boolean;
  updated: string;
};

export const projects: Project[] = [
  {
    slug: "wayerpc",
    name: "WayerPC",
    summary: "The PC half of Wayer — a desktop app that moves files between an Android phone and a computer over a hotspot. No cable, no cloud.",
    tags: ["Go", "Wails", "SQLite", "Local network"],
    stage: "ready",
    stageNote: "v0.3.0",
    previewKind: "phone-pc",
    tone: "sand",
    screenshot: "/assets/WayerPC/console.png",
    gallery: [
      { src: "/assets/WayerPC/console.png", caption: "Console — server status, traffic and a filterable live log" },
      { src: "/assets/WayerPC/file_library.png", caption: "File library — received, shared and the imported catalog, with previews" },
      { src: "/assets/WayerPC/import_section.png", caption: "Import files — find storage by name and register it in place, never copied" },
      { src: "/assets/WayerPC/settings.png", caption: "Settings — data folder, server address and build details" },
    ],
    docsUrl: "https://github.com/ojilon/WayerPC/blob/main/BUILD.md",
    repoUrl: "https://github.com/ojilon/WayerPC",
    reasonTitle: ["Ask for a file by name.", "The PC hands it over."],
    reasonBody: [
      "WayerPC is the desktop half of Wayer: a pure-Go backend behind a frameless Wails + Vite UI, running a small TCP protocol on port 5000. Connect your phone to the same hotspot and ask for a file by name — the ask command streams a single clear hit, replies MATCHES when several names are close, and falls back to an exact-name search across shared and received folders. Everything the phone uploads lands in received/ and is cataloged so it can be found again later.",
      "Everything stays local. A SQLite catalog (wayerpc.db) indexes imported paths — registered in place, never copied — and fresh uploads are sorted into images/, documents/ and presentations/ by extension. Previews are read-only and made on your machine: small thumbnails for JPEG, PNG and GIF, text excerpts for text and Office files, nothing embedded or executed. Identical content is deduplicated by a streaming SHA-256, the organizer never flattens personal folders, and the whole thing ships as a Windows installer with the data folder chosen at setup. It is the most complete project here — v0.3.0, under active development, and the tool I actually reach for.",
    ],
    featured: true,
    updated: "2026-11-29",
  },
  {
    slug: "waydirect",
    name: "WayDirect",
    summary: "The Android sister app to WayerPC — browse local storage and move files to and from the PC over the same hotspot.",
    tags: ["Android", "Java + XML", "Odin", "Material 3"],
    stage: "active",
    stageNote: "v0.1.0",
    previewKind: "phone-pc",
    tone: "sage",
    repoUrl: "https://github.com/ojilon/WayDirect",
    reasonTitle: ["The phone half of Wayer.", "Same hotspot, both directions."],
    reasonBody: [
      "WayDirect is the Android companion to WayerPC. The UI is Material 3 in Java + XML — home, files, storage, transfer, cleaner and internals tabs — with an Odin native engine behind a thin JNI bridge; there is no C or C++ in the app module. It speaks the same hotspot protocol to the PC: browse and live-search local storage, create and rename files, and queue uploads and downloads while watching the network status from the Transfer tab.",
      "Storage gives a category-by-category snapshot of the device; Cleaner hunts duplicates by size, then a partial hash, then a full hash verified byte-for-byte, plus large-file sweeps; Internals is a read-only look at the app's own index, cache, logs and manifest. The current branch is an Odin-first rewrite using the official Android bindings — arm64-v8a, API 29+ — built alongside WayerPC on the same evenings, and equally under active development.",
    ],
    featured: true,
    updated: "2026-11-29",
  },
  {
    slug: "zlanpiko",
    name: "zlanpiko",
    summary: "An offline academic manager for the everyday work of studying.",
    tags: ["Offline-first", "Academic tools", "Student workflow"],
    stage: "active",
    previewKind: "browser",
    tone: "sand",
    repoUrl: "https://github.com/ojilon/zlanpiko",
    reasonTitle: ["Study without the network.", "Keep your work in your hands."],
    reasonBody: [
      "zlanpiko is an offline academic manager for the everyday work of studying.",
      "The project is being shaped around a simple need: study tools should remain useful when a connection is unreliable.",
    ],
    featured: true,
    updated: "2026-11-01",
  },
  {
    slug: "conductino",
    name: "Conductino",
    summary: "A browser concept tuned for focused, study-oriented browsing.",
    tags: ["Browser", "Study workflow", "Focus"],
    stage: "concept",
    previewKind: "browser",
    tone: "lavender",
    repoUrl: "https://github.com/ojilon/Conductino",
    reasonTitle: ["A browser for focus.", "Designed around study, not distraction."],
    reasonBody: [
      "Conductino explores what a browser could feel like when study is the main use case.",
      "The concept is focused on making study-oriented browsing feel more intentional.",
    ],
    updated: "2026-11-01",
  },
  {
    slug: "android-scaffold-studio",
    name: "Android Scaffold Studio",
    summary:
      "Odin CLI that turns a JSON app model into a validated Android project — Java/XML, Odin JNI, or NativeActivity — with a width-aware terminal report and a line-oriented shell.",
    tags: ["Odin", "Android", "CLI", "Codegen", "JNI"],
    stage: "active",
    stageNote: "Phase 0 · v0.1.0",
    previewKind: "terminal",
    tone: "sage",
    screenshot: "/assets/Android-Scaffold-Studio/generate-report.png",
    gallery: [
      {
        src: "/assets/Android-Scaffold-Studio/generate-report.png",
        caption: "Generate report — staged validate → codegen → write plan",
      },
      {
        src: "/assets/Android-Scaffold-Studio/shell-opened.png",
        caption: "Interactive shell — line-oriented workspace on a TTY",
      },
      {
        src: "/assets/Android-Scaffold-Studio/validate-success.png",
        caption: "Validate success — plain/color stage report",
      },
      {
        src: "/assets/Android-Scaffold-Studio/build-install-run.png",
        caption: "Build → install → run on a physical device",
      },
      {
        src: "/assets/Android-Scaffold-Studio/tipcalc-device.png",
        caption: "Tip Calculator (java_xml) on device",
      },
      {
        src: "/assets/Android-Scaffold-Studio/filehasher-device.png",
        caption: "File Hasher (java_xml_odin_jni) on device",
      },
      {
        src: "/assets/Android-Scaffold-Studio/sketchpad-device.png",
        caption: "Sketch Pad (odin_native_activity) on device",
      },
    ],
    docsUrl:
      "https://github.com/ojilon/Android-Scaffold-Studio/blob/main/docs/15-cli-interface.md",
    repoUrl: "https://github.com/ojilon/Android-Scaffold-Studio",
    reasonTitle: ["Describe the app in JSON.", "Get a scaffold that builds."],
    reasonBody: [
      "Android Scaffold Studio is an Odin-first CLI: one versioned JSON model is validated against Android rules, then expanded into templates for Java/XML, Odin JNI, or NativeActivity. Generated structure is refreshed; user-owned files (Activities, native logic, project config) are preserved. Phase 0 closed with a real terminal layer — width-aware reports, plain mode for CI, and a line-oriented shell — plus device checks on all three runtimes.",
      "The point is a trustworthy loop: validate, generate, build, install, and read logs without drowning in ad-hoc printf noise. CI runs Odin tests and plain-mode smoke checks without an Android SDK. Device evidence so far is one phone (API 29, arm64); that limit is documented in the repo STATUS notes rather than oversold here.",
    ],
    featured: true, // optional — set true if you want it on the home page
    updated: "2026-12-15",
  },
  {
    slug: "releaseforge",
    name: "releaseforge",
    summary: "A terminal workspace for building and shipping releases with confidence.",
    tags: ["Terminal", "Build tooling", "Release workflow"],
    stage: "early",
    previewKind: "terminal",
    tone: "sand",
    repoUrl: "https://github.com/ojilon/releaseforge",
    reasonTitle: ["Ship with confidence.", "Build, check, release."],
    reasonBody: [
      "releaseforge is a terminal workspace for building and shipping releases.",
      "Its focus is a more deliberate release workflow, presented in a place developers already use: the terminal.",
    ],
    updated: "2026-11-01",
  },
  {
    slug: "perspecta-see",
    name: "perspecta_see",
    summary: "Visualize how browser code fits together while you explore a page.",
    tags: ["Browser", "Code visualization", "Learning tools"],
    stage: "early",
    previewKind: "shortcut",
    tone: "sage",
    repoUrl: "https://github.com/ojilon/perspecta_see",
    reasonTitle: ["See how the code fits.", "Explore a page, understand its structure."],
    reasonBody: [
      "perspecta_see explores ways to make the structure behind a browser page easier to see.",
      "The project connects everyday browsing with a closer look at the code that shapes a page.",
    ],
    updated: "2026-11-01",
  },
];

export const featuredProjects = projects.filter((project) => project.featured);
