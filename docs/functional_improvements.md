# Functional improvement ideas

This app already offers structured weekly lessons, note-taking, and support guidance. Here are five functionality upgrades that build on the current foundation and unlock a sharper experience.

1. **Ship curriculum updates from a CMS with integrity checks.** Lessons and weeks are bundled via static JSON imports, so every copy change or new module requires a full release. Move the content to a lightweight CMS or signed JSON endpoint, add payload validation, and cache/version the data so the client can refresh without redeploys.
2. **Add cloud backup and multi-device sync for profiles and journals.** Puppy profiles, journal entries, and lesson notes persist only in local MMKV storage today. Introduce optional sign-in and background sync so households can share progress safely across devices and avoid data loss on reinstall.
3. **Layer in training reminders and a simple schedule.** Weekly content and custom tasks already exist; attach push/local notifications and a calendar-style agenda so users get nudges to practice lessons or complete their own tasks at the right moments.
4. **Expose progress insights from the practice log.** The practice log tracks every session locally; surface streaks, time-of-day patterns, and adherence by week to motivate users and guide coaches, with export/share options for trainers.
5. **Make support content smarter and more searchable.** Support categories and keyword search are present—extend this with recommended tips based on the active week, recent practice notes, or journal tags, and let users bookmark/follow topics for quick retrieval.
