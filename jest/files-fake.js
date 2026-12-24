/**
 * Stands in for the phone's files, pickers, share sheet and in-app browser.
 * Files live in a Map from address to bytes. A test sets what a picker returns
 * with `files.choose({ name, mimeType, size })`, or `null` for cancel.
 */
const store = new Map();
const state = { chosen: null, camera: true };
const join = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');

class File {
  constructor(...parts) {
    this.uri = join(parts);
  }
  get exists() {
    return store.has(this.uri);
  }
  get size() {
    return store.get(this.uri)?.length ?? 0;
  }
  async arrayBuffer() {
    return new ArrayBuffer(8);
  }
  async text() {
    return store.get(this.uri);
  }
  create() {
    store.set(this.uri, '');
  }
  write(content) {
    store.set(this.uri, content);
  }
  delete() {
    store.delete(this.uri);
  }
  static downloadFileAsync = jest.fn(async (url, file) => {
    store.set(file.uri, `downloaded ${url}`);
    return file;
  });
}

class Directory {
  constructor(...parts) {
    this.uri = join(parts);
  }
  get exists() {
    return [...store.keys()].some((k) => k.startsWith(this.uri));
  }
  create() {
    store.set(`${this.uri}/`, '');
  }
  delete() {
    for (const key of store.keys()) if (key.startsWith(this.uri)) store.delete(key);
  }
}

const choose = async () => {
  if (!state.chosen) return { canceled: true, assets: null };
  const { name, mimeType, size = 100 } = state.chosen;
  const uri = `file:///cache/picked/${name}`;
  store.set(uri, 'x'.repeat(size));
  return { canceled: false, assets: [{ uri, name, fileName: name, mimeType }] };
};

const files = {
  choose: (file) => (state.chosen = file),
  allowCamera: (on) => (state.camera = on),
  onPhone: () => [...store.keys()],
  /** What the share sheet was given: the file's name and its content at that moment. */
  shared: [],
  reset() {
    store.clear();
    state.chosen = null;
    state.camera = true;
    files.shared.length = 0;
  },
};

module.exports = {
  files,
  fileSystem: { __esModule: true, File, Directory, Paths: { cache: 'file:///cache' } },
  documentPicker: { __esModule: true, getDocumentAsync: jest.fn(choose) },
  imagePicker: {
    __esModule: true,
    launchImageLibraryAsync: jest.fn(choose),
    launchCameraAsync: jest.fn(choose),
    requestCameraPermissionsAsync: jest.fn(async () => ({ granted: state.camera })),
  },
  sharing: {
    __esModule: true,
    isAvailableAsync: jest.fn(async () => true),
    shareAsync: jest.fn(async (uri) => {
      files.shared.push({ name: uri.split('/').pop(), content: store.get(uri) });
    }),
  },
  webBrowser: {
    __esModule: true,
    openBrowserAsync: jest.fn(async () => ({ type: 'cancel' })),
    dismissBrowser: jest.fn(async () => ({ type: 'dismiss' })),
  },
};
