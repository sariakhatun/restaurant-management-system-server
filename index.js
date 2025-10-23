require("dotenv").config();
const express = require("express");
const cors = require("cors");
const app = express();
const port = process.env.PORT || 3000;
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

//middleware
app.use(cors());
app.use(express.json());

var admin = require("firebase-admin");
var serviceAccount = require("./b11a11-sariakhatun-firebase-adminsdk-fbsvc-5af02fff29.json");

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.50gybqn.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

//verify firebase token
let verifyFirebaseToken = async (req, res, next) => {
  let authHeader = req.headers.authorization;

  console.log("token in the middleware from verifyToken", authHeader);

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).send({ message: "unauthorized access" });
  }
  // console.log(!authHeader || !authHeader.startsWith('Bearer '))

  let token = authHeader.split(" ")[1];
  console.log("token in the middleware from verifyToken", token);
  try {
    let decoded = await admin.auth().verifyIdToken(token);
    console.log("decoded token", decoded);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(401).send({ message: "unauthorized access from catch" });
  }
};

let verifyTokenEmail = (req, res, next) => {
  if (req.query.email !== req.decoded.email) {
    return res.status(403).send({ message: "forbidden access" });
  }
  next();
};

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();

    let foodsCollection = client.db("foodDB").collection("foods");
    let purchaseCollection = client.db("foodDB").collection("purchased");
    // ✅ Favorites Collection
    let favoritesCollection = client.db("foodDB").collection("favorites");

    // ✅ GET /favorites?email=user@example.com
    app.get("/favorites", async (req, res) => {
      try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ message: "Email required" });

        const favorites = await favoritesCollection
          .find({ userEmail: email })
          .toArray();
        res.json(favorites);
      } catch (error) {
        console.error("Error fetching favorites:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    // ✅ POST /favorites
    app.post("/favorites", async (req, res) => {
      try {
        const { foodId, userEmail, foodData } = req.body;

        if (!foodId || !userEmail) {
          return res.status(400).json({ message: "Missing required fields" });
        }

        const exists = await favoritesCollection.findOne({ foodId, userEmail });
        if (exists)
          return res.status(400).json({ message: "Already favorite" });

        const newFav = { foodId, userEmail, ...foodData };
        const result = await favoritesCollection.insertOne(newFav);

        res.json(result);
      } catch (error) {
        console.error("Error adding favorite:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    // ✅ DELETE /favorites/:id
    app.delete("/favorites/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const result = await favoritesCollection.deleteOne({
          _id: new ObjectId(id),
        });

        if (result.deletedCount === 0) {
          return res.status(404).json({ message: "Favorite not found" });
        }

        res.json({ message: "Favorite removed" });
      } catch (error) {
        console.error("Error removing favorite:", error);
        res.status(500).json({ message: "Server error" });
      }
    });

    //purchased related apis

    app.get(
      "/purchased",
      verifyFirebaseToken,
      verifyTokenEmail,
      async (req, res) => {
        const email = req.query.email;
        console.log("Fetching orders for:", email);
        let query = {
          buyerEmail: email,
        };
        let result = await purchaseCollection.find(query).toArray();
        res.send(result);
      }
    );

    app.get("/purchased/:id", async (req, res) => {
      let id = req.params.id;
      let result = await purchaseCollection.findOne({ _id: new ObjectId(id) });
      res.send(result);
    });
    //purchase post
    app.post("/purchased", async (req, res) => {
      let purchasedFood = req.body;
      let result = await purchaseCollection.insertOne(purchasedFood);
      res.send(result);
    });

    app.delete("/purchased/:id", async (req, res) => {
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let result = await purchaseCollection.deleteOne(query);
      res.send(result);
    });

    app.get("/foods", async (req, res) => {
      let { searchParams } = req.query;
      let query = {};
      if (searchParams) {
        query = {
          foodName: { $regex: searchParams, $options: "i" },
        };
      }
      const result = await foodsCollection.find(query).toArray();
      res.send(result);
    });

    //foods api
    app.get(
      "/myFoods",
      verifyFirebaseToken,
      verifyTokenEmail,
      async (req, res) => {
        const email = req.query.email;

        // if (email !== req.decoded.email) {
        //     return res.status(403).send({ message: 'forbidden access' })
        // }

        let query = {};
        if (email) {
          console.log("Fetching foods for:", email);
          query.userEmail = email;
        }

        const result = await foodsCollection.find(query).toArray();
        res.send(result);
      }
    );

    //for update purchase count

    app.get("/topFoods", async (req, res) => {
      try {
        const result = await foodsCollection
          .find()
          .sort({ purchaseCount: -1 })
          .limit(6)
          .toArray();

        res.send(result);
      } catch (error) {
        console.error("Failed to fetch top foods:", error);
        res.status(500).send({ error: "Internal Server Error" });
      }
    });

    app.patch("/foods/purchased/:id", async (req, res) => {
      const foodId = req.params.id;
      console.log("Received ID for incrementing purchaseCount:", foodId);

      try {
        const result = await foodsCollection.updateOne(
          { _id: new ObjectId(foodId) },
          { $inc: { purchaseCount: 1 } }
        );
        res.send(result);
      } catch (error) {
        console.error("Failed to increment purchase count:", error);
        res.status(500).send({ error: "Failed to increment purchase count" });
      }
    });

    app.get("/foods/:id", async (req, res) => {
      let id = req.params.id;
      let result = await foodsCollection.findOne({ _id: new ObjectId(id) });
      res.send(result);
    });
    //foods post
    app.post("/foods", async (req, res) => {
      let newFood = req.body;
      console.log(newFood);
      let result = await foodsCollection.insertOne(newFood);
      res.send(result);
    });

    app.put("/foods/:id", async (req, res) => {
      let id = req.params.id;
      let filter = { _id: new ObjectId(id) };
      let updatedFood = req.body;
      let updatedDoc = {
        $set: updatedFood,
      };
      let result = await foodsCollection.updateOne(filter, updatedDoc);
      res.send(result);
    });

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("restaurant management is running");
});

app.listen(port, () => {
  console.log(`restaurant management is running on port ${port}`);
});
