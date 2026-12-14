/** Works in every dialect. */
export const SAMPLE = `-- Best customers of the year
select c.id, c.name, count(o.id) as orders, sum(o.total) as revenue from customers c left join orders o on o.customer_id = c.id where c.country = 'DE' and o.created_at >= '2026-01-01' group by c.id, c.name having sum(o.total) > 1000 order by revenue desc;
update customers set segment = case when revenue > 5000 then 'gold' else 'silver' end where id in (select customer_id from orders where total > 100);`;
