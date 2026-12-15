const express = require('express');
const router = express.Router();
const {
  getTricks,
  getTrickById,
  createTrick,
  updateTrick,
  deleteTrick
} = require('../controllers/trickController');

router.route('/')
  .get(getTricks)
  .post(createTrick);

router.route('/:id')
  .get(getTrickById)
  .put(updateTrick)
  .delete(deleteTrick);

module.exports = router;
