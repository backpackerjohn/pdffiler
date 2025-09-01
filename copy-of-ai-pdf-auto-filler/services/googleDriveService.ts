// Type definitions for gapi and gis
declare global {
  interface Window {
    gapi: any;
    google: any;
  }
}

export interface UserProfile {
    name: string;
    email: string;
    picture: string;
}

export interface AuthStatus {
    isSignedIn: boolean;
    user: UserProfile | null;
}

export interface DriveFile {
    id: string;
    name: string;
}

const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest';
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.readonly';

let gapiInited = false;
let gisInited = false;
let scriptsLoadingPromise: Promise<void> | null = null;
let tokenClient: any = null;

/**
 * Dynamically loads Google API scripts and initializes the GAPI client.
 * Ensures that the scripts are loaded only once.
 */
const loadAndInitGapi = (): Promise<void> => {
    // If initialization is already complete, return immediately.
    if (gapiInited && gisInited) {
        return Promise.resolve();
    }

    // If scripts are currently loading, return the existing promise.
    if (scriptsLoadingPromise) {
        return scriptsLoadingPromise;
    }
    
    scriptsLoadingPromise = new Promise((resolve, reject) => {
        const checkDone = () => {
            if (gapiInited && gisInited) {
                scriptsLoadingPromise = null; // Clear the promise for future calls if needed.
                resolve();
            }
        };
        
        const scriptGapi = document.createElement('script');
        scriptGapi.src = 'https://apis.google.com/js/api.js';
        scriptGapi.async = true;
        scriptGapi.defer = true;
        scriptGapi.onload = () => {
            window.gapi.load('client:picker', () => {
                const apiKey = process.env.API_KEY;
                if (!apiKey) {
                    return reject(new Error("API_KEY environment variable is not set for Google Drive access."));
                }
                window.gapi.client.init({
                    apiKey: apiKey,
                    discoveryDocs: [DISCOVERY_DOC],
                }).then(() => {
                    gapiInited = true;
                    checkDone();
                }).catch((err: any) => reject(new Error(`GAPI client initialization failed: ${err.details}`)));
            });
        };
        scriptGapi.onerror = () => reject(new Error('Failed to load GAPI script.'));
        document.body.appendChild(scriptGapi);
        
        const scriptGis = document.createElement('script');
        scriptGis.src = 'https://accounts.google.com/gsi/client';
        scriptGis.async = true;
        scriptGis.defer = true;
        scriptGis.onload = () => {
            gisInited = true;
            checkDone();
        };
        scriptGis.onerror = () => reject(new Error('Failed to load GIS script.'));
        document.body.appendChild(scriptGis);
    });

    return scriptsLoadingPromise;
};

/**
 * Initializes the Google Identity Services token client. This must be called after
 * the GIS script has been loaded.
 */
const initializeTokenClient = (callback: (tokenResponse: any) => void) => {
    // If client is already created, no need to re-initialize.
    if (tokenClient) {
        return;
    }
    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (!googleClientId) {
        throw new Error("GOOGLE_CLIENT_ID environment variable is not set.");
    }
    if (!gisInited || !window.google?.accounts?.oauth2) {
        throw new Error("Google Identity Service script not loaded or initialized.");
    }

    tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: SCOPES,
        callback: callback,
    });
};

/**
 * Main function to trigger the sign-in process. It loads scripts on demand,
 * initializes clients, and requests an access token.
 * @param authStatusCallback A function to be called after the auth state changes.
 */
export const signIn = (authStatusCallback: () => void): Promise<void> => {
    return new Promise(async (resolve, reject) => {
        try {
            // Step 1: Ensure all Google scripts are loaded and GAPI is initialized.
            await loadAndInitGapi();

            // Step 2: Initialize the token client with the provided callback.
            // This callback will update the UI's auth state.
            initializeTokenClient((tokenResponse: any) => {
                if (tokenResponse && tokenResponse.access_token) {
                    window.gapi.client.setToken(tokenResponse);
                } else {
                    window.gapi.client.setToken(null);
                }
                authStatusCallback(); 
            });

            // Step 3: Request the access token. This will pop up the Google Sign-In window
            // and trigger the callback upon completion.
            tokenClient.requestAccessToken({ prompt: 'consent' });
            resolve(); // The promise resolves once the request is made.
        } catch(err) {
            reject(err);
        }
    });
};


export const signOut = () => {
    const token = window.gapi.client.getToken();
    if (token) {
        window.google.accounts.oauth2.revoke(token.access_token, () => {});
        window.gapi.client.setToken(null);
    }
};

export const getAuthStatus = async (): Promise<AuthStatus> => {
    // If the GAPI client isn't loaded, the user can't be signed in.
    if (!window.gapi?.client) {
        return { isSignedIn: false, user: null };
    }

    const token = window.gapi.client.getToken();
    const isSignedIn = token !== null;
    
    if (!isSignedIn) {
        return { isSignedIn: false, user: null };
    }

    try {
        const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { 'Authorization': `Bearer ${token.access_token}` },
        });
        if (!response.ok) {
            signOut(); // Token might be expired/invalid
            return { isSignedIn: false, user: null };
        }
        const user: UserProfile = await response.json();
        return { isSignedIn: true, user };

    } catch (error) {
        console.error("Error fetching user profile", error);
        return { isSignedIn: false, user: null };
    }
};

export const showFilePicker = (): Promise<{name: string, content: string} | null> => {
    return new Promise((resolve, reject) => {
        const token = window.gapi.client.getToken();
        if (!token) {
            return reject(new Error("You must be signed in to select a file."));
        }
        
        const googleClientId = process.env.GOOGLE_CLIENT_ID;
        const apiKey = process.env.API_KEY;

        if (!googleClientId || !apiKey) {
            return reject(new Error("Google API credentials are not configured in the environment."));
        }

        const view = new window.google.picker.View(window.google.picker.ViewId.DOCS);
        view.setMimeTypes("text/csv,application/vnd.google-apps.spreadsheet");

        const picker = new window.google.picker.PickerBuilder()
            .setAppId(googleClientId.split('-')[0])
            .setOAuthToken(token.access_token)
            .addView(view)
            .setDeveloperKey(apiKey)
            .setCallback(async (data: any) => {
                if (data.action === window.google.picker.Action.PICKED) {
                    const doc = data.docs[0];
                    const fileId = doc.id;
                    const fileName = doc.name;

                    try {
                        let fileContent: string;
                        if (doc.mimeType === 'application/vnd.google-apps-spreadsheet') {
                            const res = await window.gapi.client.drive.files.export({
                                fileId: fileId,
                                mimeType: 'text/csv'
                            });
                             fileContent = res.body;
                        } else {
                            const res = await window.gapi.client.drive.files.get({
                                fileId: fileId,
                                alt: 'media'
                            });
                            fileContent = res.body;
                        }
                        resolve({ name: fileName, content: fileContent });
                    } catch (err: any) {
                        console.error("Error fetching file content:", err);
                        reject(new Error(`Failed to fetch file content: ${err.result?.error?.message || err.message}`));
                    }
                } else if (data.action === window.google.picker.Action.CANCEL) {
                    resolve(null);
                }
            })
            .build();
        picker.setVisible(true);
    });
};

export const showFolderPicker = (): Promise<DriveFile | null> => {
    return new Promise((resolve, reject) => {
        const token = window.gapi.client.getToken();
        if (!token) {
            return reject(new Error("You must be signed in to select a folder."));
        }
        
        const googleClientId = process.env.GOOGLE_CLIENT_ID;
        const apiKey = process.env.API_KEY;

        if (!googleClientId || !apiKey) {
            return reject(new Error("Google API credentials are not configured in the environment."));
        }

        const view = new window.google.picker.View(window.google.picker.ViewId.FOLDERS);
        
        const picker = new window.google.picker.PickerBuilder()
            .setAppId(googleClientId.split('-')[0])
            .setOAuthToken(token.access_token)
            .addView(view)
            .setDeveloperKey(apiKey)
            .setCallback((data: any) => {
                if (data.action === window.google.picker.Action.PICKED) {
                    const folder = data.docs[0];
                    resolve({ id: folder.id, name: folder.name });
                } else if (data.action === window.google.picker.Action.CANCEL) {
                    resolve(null);
                }
            })
            .build();
        picker.setVisible(true);
    });
};

export const listPdfFilesInFolder = async (folderId: string): Promise<DriveFile[]> => {
    try {
        const response = await window.gapi.client.drive.files.list({
            q: `'${folderId}' in parents and mimeType='application/pdf' and trashed=false`,
            fields: 'files(id, name)',
            pageSize: 100
        });
        return response.result.files;
    } catch (err: any) {
        console.error("Error listing files:", err);
        throw new Error(`Failed to list files: ${err.result?.error?.message || err.message}`);
    }
};

export const downloadPdf = async (fileId: string): Promise<ArrayBuffer> => {
    try {
        const response = await window.gapi.client.drive.files.get({
            fileId: fileId,
            alt: 'media'
        });
        // The Drive API v3 returns the content in response.body as a string
        // We need to convert this string to an ArrayBuffer
        const binaryString = response.body;
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        return bytes.buffer;

    } catch (err: any) {
        console.error("Error downloading file:", err);
        throw new Error(`Failed to download file: ${err.result?.error?.message || err.message}`);
    }
};
