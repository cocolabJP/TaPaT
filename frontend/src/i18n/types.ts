export type Messages = {
  common: {
    loading: string
    cancel: string
    close: string
    countUnit: (n: number) => string
  }
  labels: {
    blockType: {
      guiding: string
      warning: string
    }
    deterioration: {
      cracked: string
      dirty: string
      faded: string
      melting: string
      wornOut: string
      normal: string
    }
  }
  status: {
    unannotated: string
    inProgress: string
    done: string
  }
  header: {
    breadcrumbsAriaLabel: string
  }
  home: {
    newProject: string
    noProjects: string
  }
  projectCard: {
    settingsAriaLabel: string
  }
  projectProgress: {
    doneOfTotal: (done: number, total: number) => string
  }
  confirmDialog: {
    defaultConfirmLabel: string
    deleting: string
  }
  createProjectDialog: {
    title: string
    closeAriaLabel: string
    projectName: string
    descriptionOptional: string
    folderPathsLabel: string
    removePathAriaLabel: string
    addDirectory: string
    creating: string
    create: string
  }
  projectBoxStats: {
    totalInstances: string
  }
  autoAnnotationDialog: {
    title: string
    detectTitle: string
    detectDescription: string
    classifyTitle: string
    classifyDescription: string
    detectResultCount: string
    detectResultSkipped: string
    classifyResultCount: string
    classifyResultSkipped: string
    cancel: string
    starting: string
    run: string
    imagesProcessed: (processed: number, total: number) => string
    processingFailed: string
    close: string
    running: string
  }
  importLabelsDialog: {
    title: string
    description: string
    blockTypeTitle: string
    blockTypeDescription: string
    deteriorationTitle: string
    deteriorationDescription: string
    cancel: string
    importing: string
    import: string
    resultImagesImported: string
    resultBoxesCreated: string
    resultSkippedExisting: string
    resultMissingLabels: string
    resultInvalidLines: string
    close: string
  }
  deteriorationPanel: {
    legend: string
  }
  typePanel: {
    legend: string
  }
  imageGallery: {
    allFilter: string
    noMatchingImages: string
  }
  shortcutHelpOverlay: {
    title: string
    ariaLabel: string
    closeAriaLabel: string
    sections: {
      type: {
        title: string
        setGuiding: string
        setWarning: string
      }
      deterioration: {
        title: string
        toggleCracked: string
        toggleDirty: string
        toggleFaded: string
        toggleMelting: string
        toggleWornOut: string
        resetToNormal: string
      }
      navigation: {
        title: string
        selectNextPrev: string
        deleteSelected: string
        copyPasteBox: string
        copyPasteLabelsOnly: string
        undoRedo: string
        toggleBoxesVisible: string
        prevNextImage: string
        completeAndAdvance: string
      }
      canvas: {
        title: string
        dragKeys: string
        drag: string
        spaceDragKeys: string
        pan: string
        wheelKeys: string
        zoom: string
        cmdDragKeys: string
        multiSelect: string
        toggleThisList: string
      }
    }
  }
  statusHud: {
    saving: string
    saveFailed: string
    saved: string
    doneCount: (done: number) => string
    reset: string
    loupe: string
    hideBoxes: string
    showBoxes: string
    undo: string
    redo: string
    completed: string
    complete: string
    shortcutsAriaLabel: string
  }
  annotationPage: {
    imageNotFound: string
  }
  projectPage: {
    settings: string
    sortByDirectory: string
    sortByFilename: string
    selectImageAriaLabel: (filename: string) => string
    filterByDirectoryAriaLabel: string
    allDirectories: string
    allFilter: string
    selectedCount: (n: number) => string
    autoAnnotation: string
    exporting: string
    export: string
    delete: string
    noImages: string
    noMatchingImages: string
    selectAllAriaLabel: string
    thumbnail: string
    directory: string
    filename: string
    statusColumn: string
    selectAllInDirectoryAriaLabel: string
    groupImageCount: (n: number) => string
    confirmDeleteTitle: string
    confirmDeleteMessage: (n: number) => string
  }
  projectSettingsPage: {
    settings: string
    title: string
    projectName: string
    description: string
    saving: string
    save: string
    storageDirectories: string
    rescanAriaLabel: string
    importLabelsAriaLabel: string
    autoAnnotationAriaLabel: string
    unregisterAriaLabel: string
    noDirectoriesRegistered: string
    folderPathPlaceholder: string
    adding: string
    add: string
    dangerZoneTitle: string
    deleteProjectDescription: string
    deleteProjectButton: string
    confirmDeleteProjectTitle: string
    confirmDeleteProjectMessage: (name: string) => string
    confirmRescanTitle: string
    confirmRescanMessage: (added: number, removed: number) => string
    confirmRescanApply: string
    confirmUnregisterTitle: string
    confirmUnregisterMessage: string
  }
}
