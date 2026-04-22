package com.example.demo.repository;

import com.example.demo.entity.UserEntity;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {
    public UserEntity loadUser(String id) {
        return new UserEntity(id, "CodeFlow");
    }
}
