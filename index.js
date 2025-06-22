const express = require('express')
const cors = require('cors');
const app = express()
const port = process.env.PORT || 3000
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config();

//middleware
app.use(cors())
app.use(express.json())




const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.50gybqn.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;


// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    let foodsCollection = client.db('foodDB').collection('foods')
    let purchaseCollection = client.db('foodDB').collection('purchased')

    //purchased related apis

    app.get('/purchased',async(req,res)=>{
        let email = req.query.email;
        console.log("Fetching orders for:", email)
        let query={
            buyerEmail: email
        }
        let result = await purchaseCollection.find(query).toArray()
        res.send(result)

    })  

    app.get('/purchased/:id',async(req,res)=>{
        let id = req.params.id;
        let result = await purchaseCollection.findOne({_id: new ObjectId(id)})
        res.send(result)

    })
    //purchase post
    app.post('/purchased',async(req,res)=>{
        let purchasedFood = req.body;
        let result = await purchaseCollection.insertOne(purchasedFood)
        res.send(result)
    })

   

   app.delete('/purchased/:id',async(req,res)=>{
        let id = req.params.id;
        let query = {_id : new ObjectId(id)}
        let result = await purchaseCollection.deleteOne(query);
        res.send(result)
    }) 
   

    //foods api

    //  app.get('/foods',async(req,res)=>{
    //     let cursor = foodsCollection.find()
    //     let result = await cursor.toArray()
    //     res.send(result)
    // })

    // app.get('/foods',async(req,res)=>{
    //     let email = req.query.email;
    //     console.log("Fetching foods for:", email)
    //     let query={
    //        userEmail: email
    //     }
    //     let result = await foodsCollection.find(query).toArray()
    //     res.send(result)

    // })  
    app.get('/foods', async (req, res) => {
  const email = req.query.email;
  let query = {};

  if (email) {
    console.log("Fetching foods for:", email);
    query.userEmail = email;
  }

  const result = await foodsCollection.find(query).toArray();
  res.send(result);
});


   
    
    app.get('/foods/:id',async(req,res)=>{
        let id = req.params.id;
        let result = await foodsCollection.findOne({_id: new ObjectId(id)})
        res.send(result)

    })
 //foods post
    app.post('/foods', async(req,res)=>{
        let newFood = req.body
        console.log(newFood)
        let result = await foodsCollection.insertOne(newFood)
        res.send(result)
    })
    
    app.put('/foods/:id',async(req,res)=>{
        let id = req.params.id;
        let filter = {_id : new ObjectId(id)}
        let updatedFood = req.body
        let updatedDoc = {
            $set: updatedFood
        }
        let result = await foodsCollection.updateOne(filter,updatedDoc)
        res.send(result)
    })



    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
   // await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('restaurant management is running')
})

app.listen(port, () => {
  console.log(`restaurant management is running on port ${port}`)
})
