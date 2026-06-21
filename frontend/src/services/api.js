import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
})

/**
 * Upload a document file.
 * @param {File} file
 * @param {(progress: number) => void} onProgress  0-100
 * @returns {Promise<{filename, raw_text, polished_text, summary}>}
 */
export async function uploadDocument(file, onProgress) {
  const form = new FormData()
  form.append('file', file)

  const { data } = await api.post('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100))
    },
  })
  return data
}

/**
 * Send a chat message about the document.
 * @param {string} documentText
 * @param {Array<{role,content}>} history
 * @param {string} message
 * @returns {Promise<{reply, conversation_history}>}
 */
export async function sendChatMessage(documentText, history, message) {
  const { data } = await api.post('/chat', {
    document_text: documentText,
    conversation_history: history,
    message,
  })
  return data
}
