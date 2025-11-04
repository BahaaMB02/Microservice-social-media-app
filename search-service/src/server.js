require('dotenv').config();
const express = require('express');
const Redis = require('ioredis');
const cors = require('cors');
const helmet = require('helmet');
const {rateLimit}=require('express-rate-limit');
const {RedisStore}=require('rate-limit-redis')

const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');
const {connectToDb} = require('./database/db');
const {connectRabbitMQ , consumeEvent}=require("./utils/rabbitmq")
const searchRoutes=require('./routes/search-service');
const { handlePostCreated, handlePostDeleted } = require('./eventHandlers/search-event-handler');

const app=express()
const PORT=process.env.PORT || 3004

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

app.use('/api/search',searchRoutes)

app.use(errorHandler)

async function startServer(){
    try{
     await connectRabbitMQ()
     
     //consume or subscribe to event

     await consumeEvent('post.created' , handlePostCreated)
     await consumeEvent('post.deleted' , handlePostDeleted)

     app.listen(PORT,()=>{
         logger.info(`Search Service running on port ${PORT}`);
     })
    }catch(err)
    {
        logger.error(`Failed to start search server ${err}`)
        process.exit(1)
    }
}

startServer()