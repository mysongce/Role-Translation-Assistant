## curl 示例

### 产品 → 开发（流式）

```bash
curl -N -X POST http://localhost:3000/api/translate/stream \
  -H "Content-Type: application/json" \
  -d "{\"direction\":\"pm_to_eng\",\"input\":\"我们需要一个智能推荐功能,提升用户停留时长\"}"
```

### 开发 → 产品（流式）

```bash
curl -N -X POST http://localhost:3000/api/translate/stream \
  -H "Content-Type: application/json" \
  -d "{\"direction\":\"eng_to_pm\",\"input\":\"我们优化了数据库查询，QPS提升了30%\"}"
```
