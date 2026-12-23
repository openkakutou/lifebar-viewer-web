---
slug: open-lifebar-dialog
title: Open another lifebar dialog
status: implemented
source: [src/shell/workspace-shell.ts]
---

# Open another lifebar dialog

`wuik-dialog` titled "Open another lifebar" holding the launch screen's folder input (36rem wide at most), rendered fresh on every open. Over the still-visible workspace, which stays as it is until a load succeeds. A success closes the dialog (never if it was already dismissed while the folder was being read) and the workspace starts over on the new lifebar; an error shows in the zone and status line inside the dialog. Esc and the close button leave everything untouched.
