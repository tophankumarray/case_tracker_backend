const Case = require('../models/Case');
const Comment = require('../models/Comment');

// POST /api/cases/:id/comments
async function addComment(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const caseDoc = await Case.findById(req.params.id);
    if (!caseDoc) return res.status(404).json({ message: 'Case not found' });

    if (req.user.role === 'Agent' && (!caseDoc.assignedTo || caseDoc.assignedTo.toString() !== req.user.id)) {
      return res.status(403).json({ message: 'You do not have access to this case' });
    }

    const comment = await Comment.create({
      caseId: caseDoc._id,
      authorId: req.user.id,
      text: text.trim(),
    });

    const populated = await comment.populate('authorId', 'name role');
    res.status(201).json({ comment: populated });
  } catch (err) {
    next(err);
  }
}

module.exports = { addComment };
