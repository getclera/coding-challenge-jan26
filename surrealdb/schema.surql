-- Applied by the seed script.

DEFINE TABLE OVERWRITE fruit SCHEMALESS;
DEFINE FIELD OVERWRITE type ON fruit TYPE string ASSERT $value IN ["apple", "orange"];
DEFINE FIELD OVERWRITE attributes ON fruit TYPE object;
DEFINE FIELD OVERWRITE preferences ON fruit TYPE object;
DEFINE FIELD OVERWRITE seed ON fruit TYPE bool DEFAULT false;
DEFINE FIELD OVERWRITE created_at ON fruit TYPE datetime DEFAULT time::now();
DEFINE INDEX OVERWRITE fruit_type ON fruit FIELDS type;

-- Edges always go apple -> match -> orange.
DEFINE TABLE OVERWRITE match TYPE RELATION IN fruit OUT fruit SCHEMALESS;
DEFINE FIELD OVERWRITE apple_to_orange ON match TYPE float;
DEFINE FIELD OVERWRITE orange_to_apple ON match TYPE float;
DEFINE FIELD OVERWRITE mutual ON match TYPE float;
