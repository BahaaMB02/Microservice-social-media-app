const express = require('express');
const router = express.Router();
const {createPost,getAllPosts,getPost,updatePost,deletePost} = require('../controllers/post-controller');
const {authenticateRequest} = require('../middleware/authMiddleware');

router.use(authenticateRequest);

router.post('/create-post', createPost);
router.get('/all-posts', getAllPosts);
router.get('/:id', getPost);
router.put('/:id', updatePost);
router.delete('/:id', deletePost);


module.exports = router;