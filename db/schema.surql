-- Clean up existing tables (Optional/Reset behavior for local dev)
REMOVE TABLE IF EXISTS apple;
REMOVE TABLE IF EXISTS orange;
REMOVE TABLE IF EXISTS matched;
REMOVE TABLE IF EXISTS conversation;
REMOVE TABLE IF EXISTS conversation_message;

-- Define Tools Table (Apple)
DEFINE TABLE apple SCHEMAFULL;
DEFINE FIELD type ON apple TYPE string;
DEFINE FIELD attributes ON apple FLEXIBLE TYPE object;
DEFINE FIELD preferences ON apple FLEXIBLE TYPE object;
DEFINE FIELD communication ON apple FLEXIBLE TYPE option<object>;
DEFINE FIELD created_at ON apple TYPE datetime DEFAULT time::now();

-- Define Tools Table (Orange)
DEFINE TABLE orange SCHEMAFULL;
DEFINE FIELD type ON orange TYPE string;
DEFINE FIELD attributes ON orange FLEXIBLE TYPE object;
DEFINE FIELD preferences ON orange FLEXIBLE TYPE object;
DEFINE FIELD communication ON orange FLEXIBLE TYPE option<object>;
DEFINE FIELD created_at ON orange TYPE datetime DEFAULT time::now();

-- Boolean attribute indexes for efficient filtering at scale
DEFINE INDEX idx_apple_hasWorm ON apple FIELDS attributes.hasWorm;
DEFINE INDEX idx_apple_hasChem ON apple FIELDS attributes.hasChemicals;
DEFINE INDEX idx_apple_hasStem ON apple FIELDS attributes.hasStem;
DEFINE INDEX idx_apple_hasLeaf ON apple FIELDS attributes.hasLeaf;

DEFINE INDEX idx_orange_hasWorm ON orange FIELDS attributes.hasWorm;
DEFINE INDEX idx_orange_hasChem ON orange FIELDS attributes.hasChemicals;
DEFINE INDEX idx_orange_hasStem ON orange FIELDS attributes.hasStem;
DEFINE INDEX idx_orange_hasLeaf ON orange FIELDS attributes.hasLeaf;

-- Define matched table (graph edge — must be TYPE RELATION for RELATE)
DEFINE TABLE matched TYPE RELATION SCHEMAFULL;
DEFINE FIELD in ON matched TYPE record;
DEFINE FIELD out ON matched TYPE record;
DEFINE FIELD apple_to_orange_score ON matched TYPE float;
DEFINE FIELD orange_to_apple_score ON matched TYPE float;
DEFINE FIELD mutual_score ON matched TYPE float;
DEFINE FIELD llm_response ON matched TYPE option<string>;
DEFINE FIELD created_at ON matched TYPE datetime DEFAULT time::now();

-- Conversation threads: high-level conversation records keyed by run/task id
DEFINE TABLE conversation SCHEMAFULL;
DEFINE FIELD id ON conversation TYPE string;
DEFINE FIELD fruit_type ON conversation TYPE string;
DEFINE FIELD fruit_id ON conversation TYPE option<string>;
DEFINE FIELD status ON conversation TYPE string;
DEFINE FIELD created_at ON conversation TYPE datetime DEFAULT time::now();

-- Optional denormalized fruit + communication snapshot for convenience
DEFINE FIELD fruit_data ON conversation FLEXIBLE TYPE option<object>;
DEFINE FIELD communication ON conversation FLEXIBLE TYPE option<object>;

-- Conversation messages: ordered timeline of system, fruit, and matchmaker messages
DEFINE TABLE conversation_message SCHEMAFULL;
DEFINE FIELD id ON conversation_message TYPE string;
DEFINE FIELD conversation_id ON conversation_message TYPE string;
DEFINE FIELD role ON conversation_message TYPE string;
DEFINE FIELD content ON conversation_message TYPE string;
DEFINE FIELD is_matches ON conversation_message TYPE option<bool>;
DEFINE FIELD top_matches ON conversation_message FLEXIBLE TYPE option<array>;
DEFINE FIELD created_at ON conversation_message TYPE datetime DEFAULT time::now();

-- Indexes to support efficient querying by conversation and recency
DEFINE INDEX idx_conversation_status ON conversation FIELDS status;
DEFINE INDEX idx_conversation_created_at ON conversation FIELDS created_at;
DEFINE INDEX idx_conversation_message_conversation_id ON conversation_message FIELDS conversation_id;
DEFINE INDEX idx_conversation_message_created_at ON conversation_message FIELDS created_at;
