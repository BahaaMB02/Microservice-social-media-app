require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const {RateLimiterRedis}=require('rate-limiter-flexible');
const Redis=require('ioredis')
const {rateLimit}=require('express-rate-limit');
const {RedisStore}=require('rate-limit-redis')

const {connectToDb} = require('./database/db');
const identityRoutes = require('./routes/identity-service');
const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

connectToDb()

const redisClient= new Redis(process.env.REDIS_URL)

// Middleware
app.use(express.json());

app.use(helmet()); 
// 🛡️ Adds various HTTP security headers automatically
// Helps protect your app from common web vulnerabilities 
// such as XSS (Cross-Site Scripting), clickjacking, and other attacks

app.use(cors());  
// 🌐 Enables Cross-Origin Resource Sharing (CORS)
// Allows your API to be safely accessed from other domains or frontend apps
// e.g., when your frontend (React/Vue) and backend (Express) are on different origins

app.use((req, res, next) => {
    logger.info(`Received ${req.method} request to${req.url}`);
    logger.debug('Request Body:', req.body);
    next();
})

//DDos protection and rate limiting
const rateLimiter=new RateLimiterRedis({
    storeClient:redisClient,
    keyPrefix:'middleware',
    points:10, // Number of requests user can make for the duration
    duration: 1, // Per 1 second
    blockDuration:300 // Block for 5 minutes if consumed more than points
})

app.use((req,res,next)=>{
    rateLimiter.consume(req.ip)
    .then(()=>next())
    .catch(()=>{
        logger.warn(`Rate Limit exceeded for IP: ${req.ip}`)
        res.status(429).json({
            success:false,
            message:'Too Many Requests'
        })
    })
})

//ip based rate limiting for sensitive endpoints
const sensitiveEndpointLimiter=rateLimit({
    windowMs:15*60*1000, //15 minutes
    max:50, //limit each IP to 50 requests per windowMs
    standardHeaders:true,
    legacyHeaders:false,
    handler:(req,res)=>{
        logger.warn(`Sensitive endpoint Rate Limit exceeded for IP: ${req.ip}`)
        res.status(429).json({
            success:false,
            message:'Too Many Requests'
        })
    },
    store:new RedisStore({
        sendCommand:(...args)=>redisClient.call(...args)
    })

})

//apply to sensitive endpoints
app.use('/api/auth/register',sensitiveEndpointLimiter);
app.use('/api/auth/login',sensitiveEndpointLimiter);

// Routes
app.use('/api/auth', identityRoutes);

// Error Handler
app.use(errorHandler)

// Start Server
app.listen(PORT, () => {
    logger.info(`Identity Service running on port ${PORT}`);
});

//  unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at:, ${promise}, reason:, ${reason}`);
});

