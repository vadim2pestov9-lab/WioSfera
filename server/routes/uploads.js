import { Router } from 'express';
import { requireAuth } from '../auth.js';
import { makeUploader, saveUploadedFile } from '../upload.js';

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth);

const fileUpload = makeUploader({ imagesOnly: false });

uploadsRouter.post('/', fileUpload.single('file'), async (req, res, next) => {
  try {
    const saved = await saveUploadedFile(req.file);
    res.status(201).json(saved);
  } catch (err) { next(err); }
});
