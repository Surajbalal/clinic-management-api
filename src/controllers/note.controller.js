import { collectErrors, readId, readString } from '../lib/validate.js';
import { deleteNote, updateNote } from '../services/note.service.js';

export async function editNote(req, res) {
  const id = readId(req.params.id, 'note id');
  const errors = [];
  const content = readString(req.body?.content, 'content', errors, { min: 1, max: 5000 });
  collectErrors(errors);

  const data = await updateNote(id, content, req.user);
  res.json({
    success: true,
    message: 'Note updated',
    data,
  });
}

export async function removeNote(req, res) {
  const id = readId(req.params.id, 'note id');
  await deleteNote(id, req.user);
  res.json({ success: true, message: 'Note deleted' });
}
