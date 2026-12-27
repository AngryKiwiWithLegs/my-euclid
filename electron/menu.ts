/** The Mac menu bar: standard menus plus this app's own commands with their shortcuts. */
import { app, Menu, shell, type MenuItemConstructorOptions } from "electron";
import type { MenuCommand } from "./types.js";

const views: { command: MenuCommand; label: string }[] = [
  { command: "dashboard", label: "Workbench" },
  { command: "training", label: "Training Sessions" },
  { command: "library", label: "Question Bank" },
  { command: "evidence", label: "Error Evidence" },
  { command: "reports", label: "Reports & Trajectory" },
  { command: "review", label: "Review Workbench" },
];

export function installMenu({
  send,
  openSettings,
}: {
  send: (command: MenuCommand) => void;
  openSettings: () => void;
}) {
  const settings: MenuItemConstructorOptions = {
    label: "Settings…",
    accelerator: "CommandOrControl+,",
    click: openSettings,
  };
  const isMac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about" },
              { type: "separator" },
              settings,
              { type: "separator" },
              { role: "services" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideOthers" },
              { role: "unhide" },
              { type: "separator" },
              { role: "quit" },
            ],
          } satisfies MenuItemConstructorOptions,
        ]
      : []),
    {
      label: "File",
      submenu: [
        {
          label: "Import Documents…",
          accelerator: "CommandOrControl+O",
          click: () => send("import-source"),
        },
        {
          label: "Upload Paper Answers…",
          accelerator: "CommandOrControl+Shift+O",
          click: () => send("import-paper"),
        },
        { type: "separator" },
        {
          label: "Back Up and Restore…",
          click: () => send("backup"),
        },
        { type: "separator" },
        ...(isMac ? [] : [settings]),
        { role: "close" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        ...views.map(({ command, label }, index) => ({
          label,
          accelerator: `CommandOrControl+${index + 1}`,
          click: () => send(command),
        })),
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
    {
      role: "help",
      submenu: [
        {
          label: "My Euclid User Guide",
          click: () =>
            void shell.openExternal(
              "https://github.com/AngryKiwiWithLegs/my-euclid/blob/main/docs/USER-GUIDE.md"
            ),
        },
        {
          label: "Official Past Contests",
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
