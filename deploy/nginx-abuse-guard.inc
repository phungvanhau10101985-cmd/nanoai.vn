# Include ở đầu location đang proxy về Node :3000.
# Khóa rỗng = nginx không tính. HTML và file tĩnh không bị hạn mức API.
limit_req zone=nanoai_hub_chat burst=2 nodelay;
limit_req zone=nanoai_api burst=60 nodelay;
limit_req_status 429;
limit_conn nanoai_conn 40;
limit_conn_status 429;
limit_req_log_level warn;
limit_conn_log_level warn;
