const en = {
  layout: {
    title: 'Channel Newsletter',
  },

  landing: {
    title: 'Channel Newsletters',
    subtitle: 'Slack channels turned into editorial newsletters',
    empty: 'No newsletters yet. Check back soon.',
    items: 'items',
    admin: 'Admin',
  },

  newsletter: {
    backToChannels: 'Back to channels',
    backToTop: 'Back to top',
    noEditions: 'No editions available for this channel.',
    tagline: "Your team's highlights",
  },

  adminLogin: {
    title: 'Admin Access',
    subtitle: 'Enter the admin password to continue',
    placeholder: 'Password',
    submit: 'Sign In',
    error: 'Incorrect password',
  },

  admin: {
    title: 'Admin Dashboard',
    logout: 'Log out',

    // API Config
    apiConfig: 'API Configuration',
    slackToken: 'Slack API Token',
    slackTokenPlaceholder: 'xoxb-...',
    litellmKey: 'LiteLLM API Key',
    litellmKeyPlaceholder: 'sk-...',
    saveConfig: 'Save',
    saved: 'Saved',
    configSaved: 'API configuration saved',
    configError: 'Failed to save configuration',

    // Channels
    channels: 'Channels',
    addChannel: 'Add Channel',
    addChannelTitle: 'Add Slack Channel',
    channelName: 'Channel',
    channelNameLabel: 'Channel name or ID',
    channelNamePlaceholder: '#channel-name or C0123456789',
    channelNameRequired: 'Please enter a channel name or ID',
    channelNameHint: 'Tip: If the name isn\'t found, open the channel in Slack → click the channel name at the top → copy the Channel ID (starts with C).',
    promptHints: 'Prompt Hints',
    promptHintsLabel: 'Prompt hints (optional)',
    promptHintsPlaceholder: 'Focus on product announcements and skip bot messages...',
    lastGenerated: 'Last Generated',
    editions: 'Editions',
    actions: 'Actions',
    never: 'Never',
    noChannels: 'No channels configured yet',
    add: 'Add',
    save: 'Save',
    channelAdded: 'Channel added',
    channelUpdated: 'Channel updated',
    channelRemoved: 'Channel removed',
    editChannelTitle: 'Edit #{name}',
    confirmRemove: 'Remove #{name}? This will delete all newsletter editions for this channel.',
    yes: 'Yes',
    no: 'No',

    // Generation
    generate: 'Generate',
    phaseScanning: 'Scanning Slack',
    phaseGenerating: 'Generating newsletter',
    phaseSaving: 'Saving',
    phaseDone: 'Done',
    generationComplete: 'Newsletter generated successfully',
    generationError: 'Generation failed',
    noNewMessages: 'No new messages since the last edition',

    // Database
    database: 'Database',
    downloadBackup: 'Download Backup',
    restoreBackup: 'Restore from Backup',
    downloading: 'Downloading...',
    restoring: 'Restoring...',
    backupDownloaded: 'Backup downloaded',
    backupFailed: 'Failed to download backup',
    restoreSuccess: '#{count} items restored successfully',
    restoreFailed: 'Failed to restore backup',
    confirmRestore: 'This will overwrite existing data with the backup. Continue?',
    invalidBackupFile: 'Invalid backup file. Must be a JSON array.',
  },

  error: {
    title: 'Something went wrong',
    defaultMessage: 'An unexpected error occurred.',
    tryAgain: 'Try again',
  },
};

export default en;
