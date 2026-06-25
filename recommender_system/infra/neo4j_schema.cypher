CREATE CONSTRAINT game_appid IF NOT EXISTS
FOR (g:Game) REQUIRE g.appid IS UNIQUE;

CREATE CONSTRAINT user_user_id IF NOT EXISTS
FOR (u:User) REQUIRE u.user_id IS UNIQUE;

CREATE CONSTRAINT tag_name IF NOT EXISTS
FOR (t:Tag) REQUIRE t.name IS UNIQUE;

// Example relationship model:
// (:Game {appid})-[:TAGGED_AS]->(:Tag {name})
// (:User {user_id})-[:CLICKED|RATED|PURCHASED {weight, ts}]->(:Game {appid})
// (:Game {appid})-[:SIMILAR_TO {score, model_version}]->(:Game {appid})
