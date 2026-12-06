# JavaScript dependency triage

Branch: `maintainability-audit-2026-12-06`  
Source: full `public/app.js` at the branch baseline.

## Runtime loading constraints

- `app.js` is loaded as a classic script, not an ES module.
- The page loads other classic scripts before and after it. Existing top-level function declarations may be visible to inline handlers and other scripts.
- Preserve initialization order and global names until every consumer is identified.
- Do not convert to `type="module"` or add bundling as part of a mechanical split.

## High fan-in shared helpers

A simple whole-file token scan found particularly high reference counts for core helpers such as `api`, `toast`, `modal`, `avatar`, `closeModal`, `can`, and `canFeature`. These are poor first extraction candidates because many features depend on them. Counts are approximate lexical occurrences, not a formal call graph.

## Low lexical reference candidates (review only)

The following declarations appeared no more than twice in the source text. This does **not** establish that they are unused: references can be indirect, embedded in generated markup, invoked from inline handlers, or consumed from another script. Do not delete them based on this list.

| Function | Approx. lexical occurrences | Definition line |
|---|---:|---:|
| `toggleMyStatusMenu` | 1 | 5 |
| `chooseMyStatus` | 2 | 14 |
| `ensureUploadProgressRoot` | 2 | 215 |
| `uploadProgressCard` | 2 | 225 |
| `uploadWithProgress` | 2 | 246 |
| `decodePushKey` | 2 | 389 |
| `syncSiteNotificationState` | 2 | 412 |
| `toggleSiteNotifications` | 2 | 430 |
| `hardRefreshSite` | 1 | 464 |
| `refreshCurrentRoomOnly` | 2 | 490 |
| `startParallelEmbed` | 2 | 540 |
| `createParallelSplit` | 2 | 626 |
| `joinParallelSplit` | 2 | 661 |
| `showPrivateMessagePopup` | 2 | 689 |
| `restoreMinimizedDM` | 2 | 762 |
| `openDMOverlayElement` | 2 | 924 |
| `startRoomMessageBackgroundSync` | 2 | 1139 |
| `startActiveDMMessageBackgroundSync` | 2 | 1224 |
| `openRoomsMorePanel` | 2 | 1796 |
| `returnToMainChat` | 1 | 1961 |
| `resetChatToolsPosition` | 2 | 2261 |
| `openMyProfileFromHeader` | 1 | 2364 |
| `openCloseFriendsManager` | 2 | 2491 |
| `openShadowAddMenu` | 2 | 2507 |
| `openShadowPostComposer` | 2 | 2514 |
| `openShadowReelComposer` | 2 | 2519 |
| `nameStickerAccessoryForMessage` | 2 | 2660 |
| `saveRecentGifSearch` | 2 | 2871 |
| `openStickerPicker` | 2 | 2915 |
| `openFireworksWish` | 2 | 3016 |
| `mcHoliSplashSound` | 2 | 3050 |
| `mcHoliPointer` | 2 | 3051 |
| `startMCHoliMode` | 2 | 3053 |
| `startMCChatFireworksLoop` | 2 | 3095 |
| `maleficentUserAge` | 2 | 3157 |
| `isMaleficentStaff` | 2 | 3167 |
| `roomForMainChat` | 2 | 3170 |
| `goToMainRoomFromRoomRefresh` | 1 | 3187 |
| `rememberMyRoom` | 2 | 3254 |
| `resolveSecretRoomCode` | 2 | 3374 |
| `handleRoomCodeInput` | 2 | 3396 |
| `postRoomAnnouncementForRoom` | 2 | 3489 |
| `postRoomAnnouncement` | 2 | 3498 |
| `moodEmoji` | 2 | 3613 |
| `isStaffUser` | 2 | 3614 |
| `openOnlinePanelMenu` | 1 | 3714 |
| `returnToMainRoomAfterPanelClose` | 1 | 3719 |
| `playYouTubeMessage` | 2 | 3805 |
| `translateMessageText` | 2 | 3819 |
| `tagUserFromMessage` | 2 | 4114 |
| `hiddenRoomMessageIds` | 2 | 4126 |
| `hideMsg` | 2 | 4129 |
| `copyMsg` | 1 | 4136 |
| `toggleMessageMore` | 2 | 4200 |
| `restoreMessageMenu` | 2 | 4239 |
| `openMessageMenu` | 2 | 4318 |
| `showStefanOptions` | 1 | 4337 |
| `mcFireworksPreference` | 1 | 4369 |
| `mcSetFireworksPreference` | 1 | 4372 |
| `playMCFireworkSound` | 2 | 4375 |
| `launchMCChatFirework` | 2 | 4390 |
| `togglePresenceMode` | 1 | 4497 |
| `canUsePartyMode` | 2 | 4581 |
| `startPartySparkles` | 2 | 4600 |
| `stopPartySparkles` | 2 | 4606 |
| `setPartyMode` | 2 | 4608 |
| `loadDoodleLibrary` | 2 | 4633 |
| `enableMessageDoubleTapQuote` | 1 | 4884 |
| `editMsg` | 2 | 4960 |
| `deleteMsg` | 2 | 4988 |
| `reactMsg` | 2 | 5011 |
| `pinMsg` | 2 | 5037 |
| `reportMsg` | 2 | 5067 |
| `getUserAge` | 1 | 5096 |
| `invisibleToggleMarkup` | 1 | 5120 |
| `toggleInvisibleMode` | 2 | 5125 |
| `userCard` | 1 | 5138 |
| `renderProfilePhotos` | 2 | 5452 |
| `openGiftPicker` | 2 | 5493 |
| `wireProfileTabActions` | 2 | 5506 |
| `loadFriends` | 1 | 5606 |
| `acceptFriend` | 2 | 5625 |
| `saveDMPrefs` | 2 | 5636 |
| `dmMediaPreviewHTML` | 2 | 5729 |
| `dmTextIsMedia` | 2 | 5751 |
| `openDMStickerPicker` | 2 | 5832 |
| `openRoomVoiceRecorder` | 2 | 5835 |
| `openDMVoiceRecorder` | 2 | 5848 |
| `forwardDMMsg` | 2 | 6132 |
| `reportDMMsg` | 2 | 6152 |
| `replyDMMsg` | 2 | 6166 |
| `cancelDMReply` | 2 | 6189 |
| `loadSearchRooms` | 2 | 6253 |
| `openResultMessage` | 2 | 6276 |
| `openNewsLikes` | 2 | 6316 |
| `openPublishNews` | 2 | 6328 |
| `openBrandNewsComposer` | 2 | 6468 |
| `editNewsPost` | 2 | 6539 |
| `deleteNews` | 2 | 6552 |
| `deleteNewsComment` | 2 | 6557 |
| `loadLeaderboard` | 2 | 6563 |
| `staffProfileNoteModal` | 2 | 6648 |
| `staffFeatureBlockModal` | 2 | 6650 |
| `rankFromProfile` | 2 | 6676 |
| `nicknameModal` | 2 | 6698 |
| `openWalletShareByUsername` | 2 | 6712 |
| `openWalletConvertModal` | 1 | 6717 |
| `openDailyRewardsPanel` | 2 | 6739 |
| `roomActionModal` | 2 | 6995 |
| `roomModerationModal` | 2 | 7003 |
| `editCurrentRoomRules` | 1 | 7013 |
| `viewCurrentRoomModerationLog` | 1 | 7014 |
| `roomRankModal` | 2 | 7015 |
| `unblockFromList` | 2 | 7026 |
| `openRoomEntryEffectsSettings` | 2 | 7079 |
| `editProfileMusic` | 2 | 7122 |
| `editRelationship` | 2 | 7146 |
| `editUsername` | 2 | 7147 |
| `editMood` | 2 | 7149 |
| `openMalBotProfileMusicMenu` | 2 | 7222 |
| `openMalBotAboutEditor` | 2 | 7223 |
| `openMalBotNameStickerEditor` | 2 | 7224 |
| `openAuroraAboutEditor` | 2 | 7225 |
| `openAccountUploadMenu` | 2 | 7232 |
| `openAccountProfileMusicMenu` | 2 | 7246 |
| `openAccountNameEditor` | 2 | 7278 |
| `openAccountEmailEditor` | 2 | 7289 |
| `openAccountPasswordEditor` | 2 | 7297 |
| `openAccountDetailsEditor` | 2 | 7303 |
| `viewAccountDetails` | 2 | 7322 |
| `confirmAccountDeletion` | 2 | 7332 |
| `privacyModal` | 2 | 7436 |
| `openModerationAction` | 2 | 7515 |
| `doModerate` | 2 | 7535 |
| `auditActionLabel` | 2 | 7542 |
| `formatAuditDetail` | 2 | 7565 |
| `renderStaffApplications` | 2 | 7704 |
| `renewSiteContent` | 2 | 7737 |
| `hardRefreshSiteCache` | 2 | 7754 |
| `inspectClearedRoomEvidence` | 2 | 7787 |
| `deleteClearedRoomEvidence` | 2 | 7803 |
| `loadStaffFilterManagement` | 2 | 7812 |
| `lookupDeveloperIp` | 2 | 8115 |
| `showIpInsights` | 1 | 8152 |
| `findUserName` | 1 | 8187 |
| `logDetails` | 1 | 8190 |
| `deleteReportedMessage` | 1 | 8198 |
| `addFilterWord` | 2 | 8202 |
| `deleteFilterWord` | 2 | 8227 |
| `viewPrivateMessageReport` | 2 | 8231 |
| `resolveReport` | 2 | 8242 |
| `dismissReport` | 1 | 8254 |
| `deleteUserActionHistory` | 2 | 8273 |
| `clearUserActionHistory` | 2 | 8277 |
| `toggleUnderConstruction` | 2 | 8368 |
| `loadGuide` | 2 | 8413 |
| `loadCommunityRules` | 2 | 8424 |
| `ownerEdit` | 2 | 8637 |
| `saveOwnerUser` | 2 | 8724 |
| `ownerDelete` | 2 | 8752 |
| `inspectDMs` | 2 | 8777 |
| `openBotManagementBot` | 2 | 8828 |
| `openCommandGuide` | 2 | 8840 |
| `updateOwnerFilterRanksSummary` | 2 | 8860 |
| `saveOwnerSiteState` | 2 | 8862 |
| `ownerFeatureGrants` | 2 | 8869 |
| `renderRow` | 2 | 8932 |
| `notificationCategory` | 2 | 9112 |
| `notificationFilterMarkup` | 1 | 9113 |
| `bindNotificationFilters` | 1 | 9114 |
| `notificationAvatarMarkup` | 2 | 9116 |
| `notificationKindIcon` | 2 | 9117 |
| `extractYoutubeVideoId` | 2 | 9244 |
| `sendYoutube` | 2 | 9294 |
| `canRoomCardPin` | 2 | 9383 |
| `openRoomThemePicker` | 1 | 9405 |
| `toggleCurrentRoomPin` | 1 | 9452 |
| `saveRoom` | 2 | 9529 |
| `deleteRoom` | 2 | 9566 |
| `openRoomCreationModal` | 2 | 9615 |
| `loadSettings` | 2 | 9688 |
| `toggleReactionPicker` | 2 | 9723 |
| `acknowledgePersistentWarning` | 2 | 9801 |
| `viewReportEvidence` | 2 | 9814 |
| `renderMcMomentsRow` | 2 | 9853 |
| `goToShare` | 2 | 9950 |
| `openMcMomentDoodle` | 2 | 9964 |

## Recommended extraction boundaries

Prefer cohesive groups with an existing boundary and minimal shared state. Candidate feature areas visible in the current app include notification filtering, room theme picker, wallet conversion UI, report actions, room moderation UI, and profile helpers. Before extraction, search all scripts and HTML for each function name, inspect closure/global dependencies, and add tests for the feature's existing behavior.

## Important limitation

This lexical scan is a triage aid only. It does not parse JavaScript, resolve scopes, or inspect references from every external script and dynamically generated string. No functions are classified as dead code, and none were removed.

## Cross-script duplicate-name and scope review

A follow-up scan covered the inline classic scripts in `public/index.html`
and the loaded scripts `app.js`, `rank-system.js`, `garden.js`,
`room-entry-effects.js`, `message-effects.js`, `sticker-reactions.js`,
`navigation-panels.js`, `calls.js`, and `social-live-rooms.js`.

It found repeated short helper names (`show`, `paint`, `draw`,
`refreshRtcConfig`, and `ensureSocket`). Inspection of the relevant source
showed these declarations are inside separate IIFEs/closures, not competing
top-level classic-script declarations. Their same names therefore do not
establish a global override or dead-code issue. No function was renamed or
removed from this scan.

The review also confirms that the app's inline event handlers and dynamically
generated feature markup make low textual reference counts insufficient proof
of dead code. The safe conclusion is to preserve these helpers unless a full
consumer and runtime test proves otherwise.
