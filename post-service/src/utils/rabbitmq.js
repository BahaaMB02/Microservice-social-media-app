const amqp=require('amqplib')
const logger=require('./logger')

let connection=null 
let channel=null

const EXCHANGE_NAME='my_app_events'

async function connectRabbitMQ() {
    try{
      connection = await amqp.connect(process.env.RABBITMQ_URL)
      channel= await connection.createChannel()

      await channel.assertExchange(EXCHANGE_NAME,'topic',{durable:false})
      logger.info('Connected to RabbitMQ')
      return channel
    }catch(err)
    {
      logger.error('Error connection to RabbitMQ' , err)
    }
}

async function publishEvent(routingKey,message)
{
    if(!channel)
    {
        await connectRabbitMQ()
    }

    channel.publish(EXCHANGE_NAME,routingKey,Buffer.from(JSON.stringify(message)))
    logger.info(`Event published: ${routingKey}`)
}


module.exports= {
    connectRabbitMQ,
    publishEvent

}