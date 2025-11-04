const express = require('express');
const router = express.Router();
const { registerUser ,loginUser , refreshTokenController,logoutUser} = require('../controllers/identity-controller')

// Route for user registration
router.post('/register', registerUser);

// Route for user login
router.post('/login', loginUser);

//route for token refresh
router.post('/refresh-token', refreshTokenController);

//route for logout
router.post('/logout', logoutUser);

module.exports = router;