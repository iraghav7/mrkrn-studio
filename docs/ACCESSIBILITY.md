# Accessibility Standard

> **For new contributors:** Start with the [New Developer Handbook](NEW_DEVELOPER_HANDBOOK.md), then use the [Documentation Hub](README.md) to understand how this specification fits the project. This document defines intended behavior for its subject; it does not by itself prove that the feature is implemented or tested. Check [Implementation Audit](IMPLEMENTATION_AUDIT.md) for source evidence and [Master Completion Checklist](MASTER_COMPLETION_CHECKLIST.md) for verification status. If this document conflicts with the current source, report and reconcile the difference—do not silently assume either is correct.


**Target:** WCAG 2.2 AA as the product goal. This document does not claim conformance.

## 1. Structure and semantics

- Use semantic landmarks: header, navigation, main, complementary content when appropriate, and footer.
- Provide one clear primary page heading and a logical heading hierarchy.
- Use native buttons for actions and links for navigation.
- Associate form labels and validation messages with their controls.
- Use tables only for tabular data and provide headers.

## 2. Keyboard interaction

- All navigation, search, menus, dialogs, and article controls must be keyboard operable.
- Focus order must follow reading order.
- Focus must be visible and not obscured by sticky UI.
- Escape should close dismissible overlays where expected.
- Do not trap focus except inside a correctly implemented modal dialog.
- Avoid keyboard shortcuts that conflict with assistive technology or browser behavior.

## 3. Screen readers

- Give icon-only controls accessible names.
- Expose toggle states with appropriate semantics (for example, pressed or checked).
- Announce asynchronous success/error feedback without moving focus unnecessarily.
- Decorative images use empty alt; informative images use meaningful alt.
- Do not use color alone to communicate state.

## 4. Visual presentation

- Meet WCAG contrast requirements for text and controls.
- Support browser zoom and text resizing without clipping.
- Respect reduced-motion preferences.
- Avoid flashing content.
- Maintain readable line length, spacing, and line height.
- Ensure dark and light themes both meet contrast requirements.

## 5. Article-specific controls

- TTS controls need labels and state feedback; announce unsupported voice capability.
- Header font-size controls expose accessible A−/A+ names and keyboard focus; no reset button or current-size readout is shown. Changes must affect only article reading text.
- Like, Save and Follow controls need accessible names and exposed pressed state.
- Share and Copy actions need clear outcome messaging.
- Table of contents links must target real headings and remain usable on mobile.

## 6. Testing

Combine automated checks with manual keyboard and screen-reader testing. Automated scans alone cannot establish accessibility conformance.

Minimum manual checks:
- Keyboard-only navigation.
- Screen-reader pass on one desktop and one mobile platform.
- 200% zoom and reflow.
- Reduced motion.
- Light/dark contrast.
- Error, empty, and success states for interactive controls.
