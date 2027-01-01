"""Only the Python process knows the PostgreSQL connection URL."""
from pathlib import Path
import os, json
from functools import lru_cache

@lru_cache
def database():
    from sqlalchemy import create_engine
    from sqlalchemy.engine import make_url
    url=make_url(os.environ['DATABASE_URL']).set(drivername='postgresql+psycopg')
    engine=create_engine(url,connect_args={'connect_timeout':3,'prepare_threshold':None},pool_pre_ping=True)
    sql=(Path(__file__).resolve().parents[2]/'database/schema.sql').read_text()
    with engine.begin() as conn:
        for statement in sql.split(';'):
            if statement.strip():
                conn.exec_driver_sql(statement)
    return engine

def archive(owner, action, result=None):
    from sqlalchemy import text
    with database().begin() as conn:
        args={'owner':owner}
        if action=='save':
            args['result']=json.dumps(result)
            key = conn.execute(text('INSERT INTO trust_reports(owner_hash,result) VALUES (:owner,CAST(:result AS jsonb)) RETURNING id'),args).scalar_one()
            # Verify the row before committing. Transaction exit also checks commit success.
            if not conn.execute(text("SELECT result=CAST(:result AS jsonb) FROM trust_reports WHERE owner_hash=:owner AND id=:id"), dict(args,id=key)).scalar_one():
                raise RuntimeError("Report verification failed")
            return key
        if action in ("truthscan","frameReview"):
            args.update(id=result["id"],data=json.dumps({action:result["value"]}))
            return conn.execute(text("UPDATE trust_reports SET result=result || CAST(:data AS jsonb) WHERE owner_hash=:owner AND id=:id"),args).rowcount
        if action=='remove':
            return conn.execute(text('DELETE FROM trust_reports WHERE owner_hash=:owner AND id=:id'),
                                {'owner': owner, 'id': result}).rowcount
        if action=='clear':
            return conn.execute(text('DELETE FROM trust_reports WHERE owner_hash=:owner'),args).rowcount
        return [dict(row) for row in conn.execute(text('SELECT id,created_at,result FROM trust_reports WHERE owner_hash=:owner ORDER BY id DESC LIMIT 50'),args).mappings()]
