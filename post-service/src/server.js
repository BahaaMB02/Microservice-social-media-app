require('dotenv').config();
const express = require('express');
const Redis = require('ioredis');
const cors = require('cors');
const helmet = require('helmet');
const {rateLimit}=require('express-rate-limit');
const {RedisStore}=require('rate-limit-redis')


const {connectToDb} = require('./database/db');
const postRoutes = require('./routes/post-service');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');
const {connectRabbitMQ}=require("./utils/rabbitmq")

const app = express();
const PORT = process.env.PORT || 3002;

connectToDb()

const redisClient= new Redis(process.env.REDIS_URL)

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
    logger.info(`Received ${req.method} request to${req.url}`);
    logger.debug('Request Body:', req.body);
    next();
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
app.use('/api/auth/create-post',sensitiveEndpointLimiter);

// Routes
app.use('/api/posts',(req,res,next)=>{
    req.redisClient=redisClient;
    next();
},postRoutes);

app.use(errorHandler)

async function startServer(){
   try {
     await connectRabbitMQ()
     app.listen(PORT, () => {
     logger.info(`Post Service running on port ${PORT}`);
     });

   } catch (error) {
     logger.error('Failed to connect to server' , error)
     process.exit(1)
   }
}

startServer()


//  unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at:, ${promise}, reason:, ${reason}`);
});
