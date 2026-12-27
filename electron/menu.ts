/** The Mac menu bar: standard menus plus this app's own commands with their shortcuts. */
import { Menu, shell, type MenuItemConstructorOptions } from "electron";
import type { MenuCommand } from "./types.js";

const views: { command: MenuCommand; label: string }[] = [
  { command: "dashboard", label: "Workbench" },
  { command: "training", label: "Training Sessions" },
  { command: "library", label: "Question Bank" },
  { command: "evidence", label: "Error Evidence" },
  { command: "reports", label: "Reports & Trajectory" },
  { command: "review", label: "Review Workbench" },
];

/** Set here rather than with app.setName, which would also rename the keychain entry that protects saved API keys. */
const appName = "My Euclid";

export function installMenu({
  send,
  openSettings,
  text,
}: {
  send: (command: MenuCommand) => void;
  openSettings: () => void;
  text: (source: string) => string;
}) {
  const settings: MenuItemConstructorOptions = {
    label: text("Settings…"),
    accelerator: "CommandOrControl+,",
    click: openSettings,
  };
  const isMac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: appName,
            submenu: [
              { role: "about", label: `${text("About")} ${appName}` },
              { type: "separator" },
              settings,
              { type: "separator" },
              { role: "services", label: text("Services") },
              { type: "separator" },
              { role: "hide", label: `${text("Hide")} ${appName}` },
              { role: "hideOthers", label: text("Hide Others") },
              { role: "unhide", label: text("Show All") },
              { type: "separator" },
              { role: "quit", label: `${text("Quit")} ${appName}` },
            ],
          } satisfies MenuItemConstructorOptions,
        ]
      : []),
    {
      label: text("File"),
      submenu: [
        {
          label: text("Import Documents…"),
          accelerator: "CommandOrControl+O",
          click: () => send("import-source"),
        },
        {
          label: text("Upload Paper Answers…"),
          accelerator: "CommandOrControl+Shift+O",
          click: () => send("import-paper"),
        },
        { type: "separator" },
        {
          label: text("Back Up and Restore…"),
          click: () => send("backup"),
        },
        { type: "separator" },
        ...(isMac ? [] : [settings]),
        { role: "close", label: text("Close Window") },
      ],
    },
    {
      role: "editMenu",
      label: text("Edit"),
      submenu: [
        { role: "undo", label: text("Undo") },
        { role: "redo", label: text("Redo") },
        { type: "separator" },
        { role: "cut", label: text("Cut") },
        { role: "copy", label: text("Copy") },
        { role: "paste", label: text("Paste") },
        { role: "delete", label: text("Delete") },
        { role: "selectAll", label: text("Select All") },
      ],
    },
    {
      label: text("View"),
      submenu: [
        ...views.map(({ command, label }, index) => ({
          label: text(label),
          accelerator: `CommandOrControl+${index + 1}`,
          click: () => send(command),
        })),
        { type: "separator" },
        { role: "resetZoom", label: text("Actual Size") },
        { role: "zoomIn", label: text("Zoom In") },
        { role: "zoomOut", label: text("Zoom Out") },
        { type: "separator" },
        { role: "togglefullscreen", label: text("Toggle Full Screen") },
      ],
    },
    {
      role: "windowMenu",
      label: text("Window"),
      submenu: [
        { role: "minimize", label: text("Minimize") },
        { role: "zoom", label: text("Zoom") },
        ...(isMac
          ? ([
              { type: "separator" },
              { role: "front", label: text("Bring All to Front") },
            ] satisfies MenuItemConstructorOptions[])
          : []),
      ],
    },
    {
      role: "help",
      label: text("Help"),
      submenu: [
        {
          label: text("My Euclid User Guide"),
          click: () =>
            void shell.openExternal(
              "https://github.com/AngryKiwiWithLegs/my-euclid/blob/main/docs/USER-GUIDE.md"
            ),
        },
        {
          label: text("Official Past Contests"),
          click: () =>
            void shell.openExternal(
              "https://cemc.uwaterloo.ca/resources/past-contests"
            ),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
